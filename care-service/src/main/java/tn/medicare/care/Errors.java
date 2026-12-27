package tn.medicare.care;

import java.sql.SQLException;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class Errors {
    @ExceptionHandler(RuntimeException.class)
    ResponseEntity<Map<String, String>> other(RuntimeException e) {
        e.printStackTrace();
        return ResponseEntity.status(500).body(Map.of("message", "Erreur interne : " + e.getClass().getSimpleName()));
    }

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Map<String, String>> api(ApiException e) {
        return ResponseEntity.status(e.status).body(Map.of("message", e.getMessage()));
    }

    // contraintes PostgreSQL : 23505 (créneau déjà pris), 23P01 (chevauchement)
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Map<String, String>> conflict(DataIntegrityViolationException e) {
        String state = e.getMostSpecificCause() instanceof SQLException s ? s.getSQLState() : "";
        String message = "23P01".equals(state) ? "Vous avez déjà un rendez-vous à cette heure." : "Ce créneau vient d’être réservé.";
        return ResponseEntity.status(409).body(Map.of("message", message));
    }
}
