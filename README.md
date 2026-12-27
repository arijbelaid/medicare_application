# MediCare : 3 microservices, 3 langages

    docker compose up -d --build --remove-orphans

| Service | Technologie | Données |
|---|---|---|
| frontend (3000) | React, Nginx | |
| auth-service (3001) | Node.js, Express | PostgreSQL, Redis |
| user-service (3002) | Python, FastAPI | MongoDB (copie des profils) |
| care-service (3003) | Java 21, Spring Boot | PostgreSQL, MongoDB |

Tests :

    docker compose exec auth-service node src/scripts/test-api.js
    docker compose exec auth-service node src/scripts/test-users.js
    docker compose exec auth-service node src/scripts/test-care.js
