package tn.medicare.care;

import static tn.medicare.care.Upstream.id;
import static tn.medicare.care.Upstream.text;

import java.sql.Timestamp;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class AppointmentController {
    private static final String FREE = "NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id = s.id AND a.status IN ('pending','confirmed'))";
    private static final String BASE = "/api/appointments";
    private final JdbcTemplate db;
    private final TransactionTemplate tx;
    private final Upstream up;

    AppointmentController(JdbcTemplate db, TransactionTemplate tx, Upstream up) {
        this.db = db;
        this.tx = tx;
        this.up = up;
    }

    @GetMapping("/health")
    Map<String, Object> health() {
        db.queryForList("SELECT 1");
        return Map.of("status", "ok", "service", "care-service");
    }

    // comparaison sans majuscules ni accents
    private static String norm(Object o) {
        String s = o == null ? "" : o.toString();
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase().trim();
    }

    private Map<String, Object> approved(String token, int doctorId) {
        return up.doctors(token).stream().filter(d -> id(d.get("id")) == doctorId).findFirst()
            .orElseThrow(() -> new ApiException(403, "Ce médecin n’est pas validé ou n’est plus disponible."));
    }

    private void history(int appointmentId, String status, String role) {
        db.update("INSERT INTO appointment_history (appointment_id, status, actor_role) VALUES (?,?,?)", appointmentId, status, role);
    }

    private static Instant instant(Object value) {
        try {
            return OffsetDateTime.parse(String.valueOf(value)).toInstant();
        } catch (java.time.format.DateTimeParseException e) {
            throw new ApiException(400, "Date invalide.");
        }
    }

    @GetMapping(BASE + "/doctors")
    List<Map<String, Object>> search(@RequestHeader(value = "Authorization", required = false) String token,
            @RequestParam(defaultValue = "") String name, @RequestParam(defaultValue = "") String specialty,
            @RequestParam(defaultValue = "") String city) {
        up.allow(token, "patient");
        var stats = db.queryForList("SELECT doctor_id, count(*)::int AS free, min(starts_at) AS next FROM slots s WHERE starts_at > now() AND " + FREE + " GROUP BY doctor_id");
        var result = new ArrayList<Map<String, Object>>();
        for (var d : up.doctors(token)) {
            if (!norm(d.get("name")).contains(norm(name)) || !norm(d.get("city")).contains(norm(city))) continue;
            if (!specialty.isEmpty() && !specialty.equals(d.get("specialty"))) continue;
            var row = new LinkedHashMap<>(d);
            var s = stats.stream().filter(x -> id(x.get("doctor_id")) == id(d.get("id"))).findFirst().orElse(null);
            row.put("free", s == null ? 0 : s.get("free"));
            row.put("next", s == null ? null : s.get("next"));
            result.add(row);
        }
        return result;
    }

    @GetMapping(BASE + "/doctors/{doctorId}/slots")
    List<Map<String, Object>> doctorSlots(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int doctorId) {
        up.allow(token, "patient");
        approved(token, doctorId);
        return db.queryForList("SELECT id, starts_at AS start, ends_at AS \"end\" FROM slots s WHERE doctor_id = ? AND starts_at > now() AND " + FREE + " ORDER BY starts_at", doctorId);
    }

    @GetMapping(BASE + "/slots")
    List<Map<String, Object>> mySlots(@RequestHeader(value = "Authorization", required = false) String token) {
        var user = up.allow(token, "doctor");
        return db.queryForList("SELECT s.id, s.starts_at AS start, s.ends_at AS \"end\", a.status, a.patient_name AS patient FROM slots s "
            + "LEFT JOIN appointments a ON a.slot_id = s.id AND a.status IN ('pending','confirmed') "
            + "WHERE s.doctor_id = ? AND s.ends_at > now() ORDER BY s.starts_at", id(user.get("id")));
    }

    @PostMapping(BASE + "/slots")
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    Map<String, Object> addSlots(@RequestHeader(value = "Authorization", required = false) String token, @RequestBody Map<String, Object> body) {
        int doctor = id(up.allow(token, "doctor").get("id"));
        Instant start = instant(body.get("start")), end = instant(body.get("end"));
        int minutes = id(body.get("duration"));
        if (!end.isAfter(start)) throw new ApiException(400, "L’heure de fin doit être après l’heure de début.");
        if (!start.isAfter(Instant.now())) throw new ApiException(400, "La plage doit être dans le futur.");
        if (!List.of(15, 20, 30, 45, 60).contains(minutes)) throw new ApiException(400, "Durée invalide.");
        Duration range = Duration.between(start, end), step = Duration.ofMinutes(minutes);
        if (range.compareTo(Duration.ofHours(12)) > 0) throw new ApiException(400, "Une plage ne peut pas dépasser 12 heures.");
        if (range.compareTo(step) < 0) throw new ApiException(400, "La plage est plus courte qu’un créneau.");
        approved(token, doctor);
        int created = 0, total = 0;
        for (Instant t = start; !t.plus(step).isAfter(end); t = t.plus(step)) {
            total++;
            created += db.update("INSERT INTO slots (doctor_id, starts_at, ends_at) VALUES (?,?,?) ON CONFLICT DO NOTHING",
                doctor, Timestamp.from(t), Timestamp.from(t.plus(step)));
        }
        if (created == 0) throw new ApiException(409, "Ces créneaux existent déjà.");
        return Map.of("created", created, "skipped", total - created);
    }

    @DeleteMapping(BASE + "/slots/{slotId}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void deleteSlot(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int slotId) {
        var user = up.allow(token, "doctor");
        if (db.update("DELETE FROM slots s WHERE id = ? AND doctor_id = ? AND " + FREE, slotId, id(user.get("id"))) == 0)
            throw new ApiException(409, "Créneau introuvable ou déjà réservé.");
    }

    @PostMapping(BASE)
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    Map<String, Object> book(@RequestHeader(value = "Authorization", required = false) String token, @RequestBody Map<String, Object> body) {
        int patient = id(up.allow(token, "patient").get("id"));
        var slots = db.queryForList("SELECT * FROM slots WHERE id = ? AND starts_at > now()", id(body.get("slotId")));
        if (slots.isEmpty()) throw new ApiException(404, "Créneau introuvable.");
        var slot = slots.get(0);
        var doc = approved(token, id(slot.get("doctor_id")));
        var me = up.me(token);
        Integer appointment = tx.execute(status -> {
            Integer created = db.queryForObject("INSERT INTO appointments (slot_id, doctor_id, patient_id, doctor_name, specialty, city, patient_name, patient_phone, reason, starts_at, ends_at) "
                + "VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING id", Integer.class, slot.get("id"), slot.get("doctor_id"), patient,
                doc.get("name"), doc.get("specialty"), doc.get("city"), me.get("name"), me.get("phone"), text(body, "reason", 500), slot.get("starts_at"), slot.get("ends_at"));
            history(created, "pending", "patient");
            return created;
        });
        return Map.of("id", appointment, "status", "pending");
    }

    @GetMapping(BASE)
    List<Map<String, Object>> mine(@RequestHeader(value = "Authorization", required = false) String token) {
        var user = up.allow(token, "patient", "doctor");
        String column = "doctor".equals(user.get("role")) ? "doctor_id" : "patient_id";
        var rows = db.queryForList("SELECT id, doctor_id AS \"doctorId\", status, reason, doctor_name AS \"doctorName\", specialty, city, patient_name AS \"patientName\", "
            + "patient_phone AS \"patientPhone\", starts_at AS start, ends_at AS \"end\" FROM appointments WHERE " + column + " = ? ORDER BY starts_at", id(user.get("id")));
        for (var row : rows)
            row.put("history", db.queryForList("SELECT status, actor_role AS \"by\", changed_at AS \"at\" FROM appointment_history WHERE appointment_id = ? ORDER BY id", row.get("id")));
        return rows;
    }

    // Le patient modifie son rendez-vous : motif et, s'il le souhaite, un autre créneau du même médecin
    @PutMapping(BASE + "/{appointmentId}")
    Map<String, Object> reschedule(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int appointmentId,
            @RequestBody Map<String, Object> body) {
        int patient = id(up.allow(token, "patient").get("id"));
        tx.executeWithoutResult(status -> {
            var found = db.queryForList("SELECT * FROM appointments WHERE id = ? AND patient_id = ? AND status IN ('pending','confirmed') AND starts_at > now()",
                appointmentId, patient);
            if (found.isEmpty()) throw new ApiException(409, "Ce rendez-vous ne peut plus être modifié.");
            db.update("UPDATE appointments SET reason = ? WHERE id = ?", text(body, "reason", 500), appointmentId);
            int slotId = id(body.get("slotId"));
            if (slotId == 0) return; // même date
            var slots = db.queryForList("SELECT * FROM slots s WHERE id = ? AND doctor_id = ? AND starts_at > now() AND " + FREE,
                slotId, found.get(0).get("doctor_id"));
            if (slots.isEmpty()) throw new ApiException(409, "Ce créneau n’est plus disponible.");
            var slot = slots.get(0);
            // nouvelle date : le médecin doit confirmer à nouveau
            db.update("UPDATE appointments SET slot_id = ?, starts_at = ?, ends_at = ?, status = 'pending' WHERE id = ?",
                slotId, slot.get("starts_at"), slot.get("ends_at"), appointmentId);
            history(appointmentId, "pending", "patient");
        });
        return Map.of("ok", true);
    }

    @PatchMapping(BASE + "/{appointmentId}")
    Map<String, Object> act(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int appointmentId, @RequestBody Map<String, Object> body) {
        var user = up.allow(token, "patient", "doctor");
        String role = (String) user.get("role"), action = text(body, "action", 10);
        String target = switch (action) {
            case "confirm" -> "confirmed";
            case "refuse" -> "refused";
            case "cancel" -> "cancelled";
            default -> throw new ApiException(400, "Action invalide.");
        };
        if (!"cancel".equals(action) && !"doctor".equals(role)) throw new ApiException(403, "Action réservée au médecin.");
        if ("doctor".equals(role)) approved(token, id(user.get("id")));
        String column = "doctor".equals(role) ? "doctor_id" : "patient_id";
        String from = "cancel".equals(action) ? "('pending','confirmed')" : "('pending')";
        tx.executeWithoutResult(status -> {
            if (db.update("UPDATE appointments SET status = ? WHERE id = ? AND " + column + " = ? AND status IN " + from + " AND starts_at > now()",
                    target, appointmentId, id(user.get("id"))) == 0)
                throw new ApiException(409, "Ce rendez-vous ne peut plus être modifié.");
            history(appointmentId, target, role);
        });
        return Map.of("id", appointmentId, "status", target);
    }

    // ----- Administrateur -----
    private void doctorFree(int doctor, Instant start, Instant end, int except) {
        if (!db.queryForList("SELECT 1 FROM appointments WHERE doctor_id = ? AND id <> ? AND status IN ('pending','confirmed') AND starts_at < ? AND ends_at > ?",
                doctor, except, Timestamp.from(end), Timestamp.from(start)).isEmpty())
            throw new ApiException(409, "Le médecin a déjà un rendez-vous à cette heure.");
    }

    private List<Map<String, Object>> count(String column) {
        return db.queryForList("SELECT COALESCE(" + column + ", 'Non précisé') AS label, count(*)::int AS total FROM appointments GROUP BY 1 ORDER BY 2 DESC");
    }

    @GetMapping(BASE + "/admin")
    Map<String, Object> all(@RequestHeader(value = "Authorization", required = false) String token) {
        up.allow(token, "admin");
        var rows = db.queryForList("SELECT id, doctor_id AS \"doctorId\", patient_id AS \"patientId\", doctor_name AS \"doctorName\", "
            + "patient_name AS \"patientName\", specialty, reason, status, starts_at AS start FROM appointments ORDER BY starts_at DESC");
        return Map.of("appointments", rows, "stats", Map.of("status", count("status"), "specialty", count("specialty")));
    }

    @PostMapping(BASE + "/admin")
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    Map<String, Object> create(@RequestHeader(value = "Authorization", required = false) String token, @RequestBody Map<String, Object> body) {
        up.allow(token, "admin");
        var accounts = up.accounts(token);
        var doc = accounts.stream().filter(u -> id(u.get("id")) == id(body.get("doctorId")) && "doctor".equals(u.get("role"))
            && "approved".equals(u.get("status")) && Boolean.TRUE.equals(u.get("active"))).findFirst().orElse(null);
        var patient = accounts.stream().filter(u -> id(u.get("id")) == id(body.get("patientId")) && "patient".equals(u.get("role"))
            && Boolean.TRUE.equals(u.get("active"))).findFirst().orElse(null);
        if (doc == null || patient == null) throw new ApiException(400, "Choisissez un médecin validé et un patient actif.");
        Instant start = instant(body.get("start")), end = start.plus(Duration.ofMinutes(30));
        tx.executeWithoutResult(status -> {
            doctorFree(id(doc.get("id")), start, end, 0);
            Integer created = db.queryForObject("INSERT INTO appointments (doctor_id, patient_id, doctor_name, specialty, city, patient_name, patient_phone, reason, starts_at, ends_at, status) "
                + "VALUES (?,?,?,?,?,?,?,?,?,?,'confirmed') RETURNING id", Integer.class, id(doc.get("id")), id(patient.get("id")), doc.get("name"),
                doc.get("specialty"), doc.get("city"), patient.get("name"), patient.get("phone"), text(body, "reason", 500), Timestamp.from(start), Timestamp.from(end));
            history(created, "confirmed", "admin");
        });
        return Map.of("ok", true);
    }

    @PutMapping(BASE + "/admin/{appointmentId}")
    Map<String, Object> update(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int appointmentId, @RequestBody Map<String, Object> body) {
        up.allow(token, "admin");
        String wanted = text(body, "status", 10);
        if (!List.of("pending", "confirmed", "refused", "cancelled").contains(wanted)) throw new ApiException(400, "Statut invalide.");
        change(appointmentId, body, wanted, "admin", 0);
        return Map.of("ok", true);
    }

    // doctorId = 0 : administrateur ; sinon le rendez-vous doit appartenir à ce médecin
    private void change(int appointmentId, Map<String, Object> body, String wanted, String actor, int doctorId) {
        Instant start = instant(body.get("start"));
        tx.executeWithoutResult(status -> {
            var found = db.queryForList("SELECT * FROM appointments WHERE id = ?", appointmentId);
            if (found.isEmpty() || (doctorId != 0 && id(found.get(0).get("doctor_id")) != doctorId))
                throw new ApiException(404, "Rendez-vous introuvable.");
            var old = found.get(0);
            Instant end = start.plus(Duration.ofMinutes(30));
            // une date déplacée libère l'ancien créneau
            boolean same = ((Timestamp) old.get("starts_at")).toInstant().equals(start);
            if (same) end = ((Timestamp) old.get("ends_at")).toInstant();
            if (wanted.equals("pending") || wanted.equals("confirmed")) doctorFree(id(old.get("doctor_id")), start, end, appointmentId);
            db.update("UPDATE appointments SET status = ?, reason = ?, starts_at = ?, ends_at = ?, slot_id = ? WHERE id = ?",
                wanted, text(body, "reason", 500), Timestamp.from(start), Timestamp.from(end), same ? old.get("slot_id") : null, appointmentId);
            history(appointmentId, wanted, actor);
        });
    }

    // ----- Médecin : ses propres rendez-vous -----
    @PostMapping(BASE + "/doctor")
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    Map<String, Object> doctorCreate(@RequestHeader(value = "Authorization", required = false) String token, @RequestBody Map<String, Object> body) {
        int doctor = id(up.allow(token, "doctor").get("id"));
        var doc = approved(token, doctor);
        var patient = up.patients(token).stream().filter(p -> id(p.get("id")) == id(body.get("patientId"))).findFirst()
            .orElseThrow(() -> new ApiException(404, "Patient introuvable."));
        Instant start = instant(body.get("start")), end = start.plus(Duration.ofMinutes(30));
        if (!start.isAfter(Instant.now())) throw new ApiException(400, "La date doit être dans le futur.");
        tx.executeWithoutResult(status -> {
            doctorFree(doctor, start, end, 0);
            Integer created = db.queryForObject("INSERT INTO appointments (doctor_id, patient_id, doctor_name, specialty, city, patient_name, patient_phone, reason, starts_at, ends_at, status) "
                + "VALUES (?,?,?,?,?,?,?,?,?,?,'confirmed') RETURNING id", Integer.class, doctor, id(patient.get("id")), doc.get("name"),
                doc.get("specialty"), doc.get("city"), patient.get("name"), patient.get("phone"), text(body, "reason", 500), Timestamp.from(start), Timestamp.from(end));
            history(created, "confirmed", "doctor");
        });
        return Map.of("ok", true);
    }

    @PutMapping(BASE + "/doctor/{appointmentId}")
    Map<String, Object> doctorUpdate(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int appointmentId, @RequestBody Map<String, Object> body) {
        int doctor = id(up.allow(token, "doctor").get("id"));
        approved(token, doctor);
        String wanted = text(body, "status", 10);
        if (!List.of("pending", "confirmed", "refused", "cancelled").contains(wanted)) throw new ApiException(400, "Statut invalide.");
        change(appointmentId, body, wanted, "doctor", doctor);
        return Map.of("ok", true);
    }

    @DeleteMapping(BASE + "/doctor/{appointmentId}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void doctorDelete(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int appointmentId) {
        int doctor = id(up.allow(token, "doctor").get("id"));
        approved(token, doctor);
        if (db.update("DELETE FROM appointments WHERE id = ? AND doctor_id = ?", appointmentId, doctor) == 0)
            throw new ApiException(404, "Rendez-vous introuvable.");
    }

    @DeleteMapping(BASE + "/admin/{appointmentId}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void delete(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable int appointmentId) {
        up.allow(token, "admin");
        db.update("DELETE FROM appointments WHERE id = ?", appointmentId);
    }
}
