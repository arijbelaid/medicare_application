package tn.medicare.care;

import static tn.medicare.care.Upstream.id;
import static tn.medicare.care.Upstream.text;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.web.bind.annotation.*;

// L'administrateur n'a aucun accès aux données médicales
@RestController
@RequestMapping("/api/treatments")
public class TreatmentController {
    private static final String COLLECTION = "treatments";
    private static final String PROMPT = "Tu es l’assistant santé de MediCare. Réponds en français, simplement. Tu expliques et orientes, sans poser de diagnostic ni modifier un traitement. Invite à consulter un médecin. En cas d’urgence, dis d’appeler le 190 (SAMU, Tunisie).";
    private final MongoTemplate mongo;
    private final Upstream up;
    private final Map<Integer, List<Long>> used = new ConcurrentHashMap<>();
    private final ObjectMapper json = new ObjectMapper();
    @Value("${GEMINI_API_KEY:}") private String key;
    @Value("${LLM_MODEL:gemini-3.8-flash}") private String model;

    TreatmentController(MongoTemplate mongo, Upstream up) {
        this.mongo = mongo;
        this.up = up;
    }

    // Le user-service ne répond qu'à un médecin validé
    private int patient(String token, Object patientId) {
        return up.patients(token).stream().map(p -> id(p.get("id"))).filter(i -> i == id(patientId)).findFirst()
            .orElseThrow(() -> new ApiException(404, "Patient introuvable."));
    }

    private static Document clean(Map<String, Object> body) {
        var d = new Document("type", text(body, "type", 30)).append("name", text(body, "name", 120))
            .append("duration", text(body, "duration", 100)).append("advice", text(body, "advice", 1000));
        boolean diet = "Régime alimentaire".equals(d.getString("type"));
        // champs propres au régime ou au médicament
        for (String field : diet ? List.of("goal", "allowed", "forbidden", "meals") : List.of("dosage"))
            d.append(field, text(body, field, 1000));
        if (!diet && !"Médicament".equals(d.getString("type"))) throw new ApiException(400, "Type invalide.");
        if (d.getString("name").isEmpty() || d.getString(diet ? "goal" : "dosage").isEmpty())
            throw new ApiException(400, diet ? "Le nom et l’objectif du régime sont obligatoires." : "Le nom et la posologie sont obligatoires.");
        return d;
    }

    private static Map<String, Object> show(Document d) {
        var out = new LinkedHashMap<String, Object>(d);
        out.put("id", out.remove("_id").toString());
        return out;
    }

    // Chacun ne modifie et ne supprime que ce qu'il a lui-même créé
    private Document own(String treatmentId, Map<String, Object> user) {
        Document found = ObjectId.isValid(treatmentId) ? mongo.findById(new ObjectId(treatmentId), Document.class, COLLECTION) : null;
        if (found == null || id(found.get("authorId")) != id(user.get("id")))
            throw new ApiException(404, "Vous ne pouvez modifier que vos propres saisies.");
        return found;
    }

    @GetMapping
    List<Map<String, Object>> list(@RequestHeader(value = "Authorization", required = false) String token,
            @RequestParam(defaultValue = "") String patientId) {
        var user = up.allow(token, "patient", "doctor");
        int who = "doctor".equals(user.get("role")) ? patient(token, patientId) : id(user.get("id"));
        var query = new Query(Criteria.where("patientId").is(who)).with(Sort.by(Sort.Direction.DESC, "createdAt"));
        return mongo.find(query, Document.class, COLLECTION).stream().map(TreatmentController::show).toList();
    }

    @PostMapping
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    Map<String, Object> add(@RequestHeader(value = "Authorization", required = false) String token, @RequestBody Map<String, Object> body) {
        var user = up.allow(token, "patient", "doctor");
        int who = "doctor".equals(user.get("role")) ? patient(token, body.get("patientId")) : id(user.get("id"));
        var doc = clean(body).append("patientId", who).append("authorId", id(user.get("id")))
            .append("authorName", user.get("name")).append("createdAt", new Date());
        return show(mongo.insert(doc, COLLECTION));
    }

    @PutMapping("/{treatmentId}")
    Map<String, Object> edit(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String treatmentId,
            @RequestBody Map<String, Object> body) {
        var user = up.allow(token, "patient", "doctor");
        var found = own(treatmentId, user);
        if ("doctor".equals(user.get("role"))) patient(token, found.get("patientId"));
        found.putAll(clean(body));
        mongo.save(found, COLLECTION);
        return Map.of("ok", true);
    }

    @DeleteMapping("/{treatmentId}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void remove(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String treatmentId) {
        mongo.remove(own(treatmentId, up.allow(token, "patient", "doctor")), COLLECTION);
    }

    @PostMapping("/chat")
    Map<String, Object> chat(@RequestHeader(value = "Authorization", required = false) String token, @RequestBody Map<String, Object> body) {
        int user = id(up.allow(token, "patient").get("id"));
        if (key.isBlank()) throw new ApiException(503, "Assistant non configuré : ajoutez GEMINI_API_KEY dans le fichier .env.");
        long now = System.currentTimeMillis();
        var recent = new ArrayList<>(used.getOrDefault(user, List.of()));
        recent.removeIf(t -> t < now - 3_600_000);
        if (recent.size() >= 20) throw new ApiException(429, "Limite atteinte, réessayez plus tard.");
        recent.add(now);
        used.put(user, recent);

        var parts = new ArrayList<Object>();
        if (body.get("file") instanceof Map<?, ?> file) {
            if (!Set.of("application/pdf", "image/jpeg", "image/png").contains(String.valueOf(file.get("type"))))
                throw new ApiException(400, "Fichier PDF, JPG ou PNG uniquement.");
            parts.add(Map.of("inline_data", Map.of("mime_type", file.get("type"), "data", String.valueOf(file.get("data")))));
        }
        String question = text(body, "question", 2000);
        parts.add(Map.of("text", question.isEmpty() ? "Explique ces résultats d’analyses." : question));
        try {
            var payload = Map.of("systemInstruction", Map.of("parts", List.of(Map.of("text", PROMPT))),
                "contents", List.of(Map.of("role", "user", "parts", parts)));
            var client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(java.time.Duration.ofSeconds(10)).build();
            HttpResponse<String> response = null;
            // si le premier modèle est lent, saturé ou introuvable, on essaie un modèle plus léger
            var names = List.of(model.trim(), "gemini-flash-lite-latest");
            for (int i = 0; i < names.size(); i++) {
                var request = HttpRequest.newBuilder(URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + names.get(i) + ":generateContent"))
                    .timeout(java.time.Duration.ofSeconds(i == 0 ? 40 : 60))
                    .header("x-goog-api-key", key.trim()).header("content-type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(payload))).build();
                try {
                    response = client.send(request, HttpResponse.BodyHandlers.ofString());
                } catch (java.net.http.HttpTimeoutException e) {
                    if (i == names.size() - 1) throw e;
                    System.err.println("[chat] délai dépassé avec " + names.get(i));
                    continue;
                }
                if (!List.of(404, 429, 500, 503).contains(response.statusCode())) break;
            }
            if (response.statusCode() != 200) {
                System.err.println("[chat] " + response.statusCode() + " " + response.body());
                String detail = json.readTree(response.body()).path("error").path("message").asText();
                throw new ApiException(502, "Gemini a répondu " + response.statusCode() + " : " + detail);
            }
            var answer = new StringBuilder();
            for (JsonNode part : json.readTree(response.body()).path("candidates").path(0).path("content").path("parts"))
                if (!part.path("thought").asBoolean()) answer.append(part.path("text").asText());
            return Map.of("answer", answer.length() == 0 ? "Je n’ai pas pu répondre à cette demande." : answer.toString());
        } catch (IOException e) {
            System.err.println("[chat] " + e);
            throw new ApiException(502, "Impossible de joindre Gemini (" + e.getClass().getSimpleName() + "). Vérifiez la connexion Internet.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(502, "L’assistant est indisponible.");
        }
    }
}
