package tn.medicare.care;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Appels vers auth-service et user-service avec le jeton de l'utilisateur
@Component
public class Upstream {
    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();
    @Value("${AUTH_SERVICE_URL:http://localhost:3001}") private String auth;
    @Value("${USER_SERVICE_URL:http://localhost:3002}") private String users;

    private Object get(String url, String token) {
        try {
            var request = HttpRequest.newBuilder(URI.create(url)).header("Authorization", token == null ? "" : token).build();
            var response = http.send(request, HttpResponse.BodyHandlers.ofString());
            Object body = json.readValue(response.body(), Object.class);
            if (response.statusCode() >= 400) {
                Object message = body instanceof Map<?, ?> m ? m.get("message") : null;
                throw new ApiException(response.statusCode(), message == null ? "Accès refusé." : message.toString());
            }
            return body;
        } catch (IOException e) {
            throw new ApiException(502, "Service indisponible.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(502, "Service indisponible.");
        }
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> list(Object o) {
        return (List<Map<String, Object>>) o;
    }

    @SuppressWarnings("unchecked")
    Map<String, Object> allow(String token, String... roles) {
        var user = (Map<String, Object>) ((Map<String, Object>) get(auth + "/api/auth/verify", token)).get("user");
        if (!Arrays.asList(roles).contains((String) user.get("role"))) throw new ApiException(403, "Accès non autorisé.");
        return user;
    }

    @SuppressWarnings("unchecked")
    Map<String, Object> me(String token) {
        return (Map<String, Object>) get(auth + "/api/auth/me", token);
    }

    List<Map<String, Object>> doctors(String token) {
        return list(get(auth + "/api/auth/doctors", token));
    }

    List<Map<String, Object>> accounts(String token) {
        return list(get(users + "/api/users", token));
    }

    List<Map<String, Object>> patients(String token) {
        return list(get(users + "/api/users/patients", token));
    }

    static int id(Object value) {
        String s = String.valueOf(value);
        return s.matches("\\d{1,9}") ? Integer.parseInt(s) : 0;
    }

    static String text(Map<String, Object> body, String key, int max) {
        String s = body.get(key) == null ? "" : body.get(key).toString().trim();
        return s.length() > max ? s.substring(0, max) : s;
    }
}
