"""Gestion des comptes (administrateur, médecin, patient)."""
import logging, os, time
from datetime import datetime, timezone
import httpx
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, Histogram, generate_latest
from pymongo import MongoClient

AUTH = os.getenv("AUTH_SERVICE_URL", "http://localhost:3001")
KEY = os.getenv("INTERNAL_KEY", "")
# MongoDB : copie des profils et journal ; l'auth-service reste la référence
db = MongoClient(os.getenv("MONGO_URL", "mongodb://localhost:27017"), serverSelectionTimeoutMS=2000).medicare_users
FIELDS = ["name", "role", "status", "phone", "gender", "birthDate", "diseases", "specialty", "city", "price", "bio"]
app = FastAPI()


@app.exception_handler(HTTPException)
def on_error(_, exc):
    return JSONResponse({"message": exc.detail}, status_code=exc.status_code)


@app.exception_handler(httpx.HTTPError)
def on_upstream(_, exc):
    return JSONResponse({"message": "Service d’authentification indisponible."}, status_code=502)


def allow(*roles):
    def check(request: Request):
        r = httpx.get(f"{AUTH}/api/auth/verify", headers={"Authorization": request.headers.get("authorization", "")})
        data = r.json()
        if r.status_code != 200:
            raise HTTPException(r.status_code, data.get("message"))
        if data["user"]["role"] not in roles:
            raise HTTPException(403, "Accès non autorisé.")
        return data["user"]
    return check


def save(data, user, request, target):
    try:
        for u in data if isinstance(data, list) else [data]:
            if isinstance(u, dict) and u.get("id"):
                doc = {k: u[k] for k in FIELDS if k in u}
                doc["updatedAt"] = datetime.now(timezone.utc)
                db.profiles.update_one({"userId": u["id"]}, {"$set": doc}, upsert=True)
        if request.method != "GET":
            db.journal.insert_one({"actorId": user["id"], "actorRole": user["role"], "action": request.method,
                                   "target": request.url.path, "at": datetime.now(timezone.utc)})
        if request.method == "DELETE":
            db.profiles.delete_one({"userId": target})
    except Exception as e:  # une panne de MongoDB ne bloque pas la gestion des comptes
        logging.error("[mongo] %s", e)


def forward(request, tasks, user, path, body=None, target=None):
    r = httpx.request(request.method, f"{AUTH}/internal{path}", headers={"x-internal-key": KEY}, json=body, timeout=30)
    kind = r.headers.get("content-type", "")
    if r.is_success:
        tasks.add_task(save, r.json() if "json" in kind else None, user, request, target)
    return Response(r.content if r.status_code != 204 else None, r.status_code, {"Cache-Control": "no-store"}, kind or None)


async def payload(request: Request):
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "Corps de requête JSON invalide.")
    if not isinstance(body, dict):
        raise HTTPException(400, "Corps de requête JSON invalide.")
    if isinstance(body.get("diseases"), list):  # cases cochées : « a, b, c »
        body["diseases"] = ", ".join(dict.fromkeys(s for s in (str(x).strip() for x in body["diseases"]) if s))
    return body


def not_self(user, uid):
    if uid == user["id"]:
        raise HTTPException(400, "Action impossible sur votre propre compte.")


Admin, Doctor = Depends(allow("admin")), Depends(allow("doctor"))


DURATION = Histogram("http_request_duration_seconds", "Durée des requêtes HTTP", ["method", "status"])


@app.middleware("http")
async def measure(request: Request, call_next):
    if request.url.path == "/metrics":
        return await call_next(request)
    start = time.perf_counter()
    response = await call_next(request)
    DURATION.labels(request.method, response.status_code).observe(time.perf_counter() - start)
    return response


@app.get("/metrics")
def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.get("/health")
def health():
    return {"status": "ok", "service": "user-service"}


@app.put("/api/users/me")
def update_me(request: Request, tasks: BackgroundTasks, body=Depends(payload), user=Depends(allow("patient", "doctor", "admin"))):
    return forward(request, tasks, user, f"/users/{user['id']}/profile", body)


@app.delete("/api/users/me")
def delete_me(request: Request, tasks: BackgroundTasks, user=Depends(allow("patient", "doctor"))):
    return forward(request, tasks, user, f"/users/{user['id']}", target=user["id"])


@app.get("/api/users/patients")
def patients(request: Request, tasks: BackgroundTasks, user=Doctor):
    return forward(request, tasks, user, f"/patients?doctor={user['id']}")


@app.post("/api/users/patients")
def add_patient(request: Request, tasks: BackgroundTasks, body=Depends(payload), user=Doctor):
    return forward(request, tasks, user, f"/patients?doctor={user['id']}", body)


@app.put("/api/users/patients/{uid}")
def edit_patient(uid: int, request: Request, tasks: BackgroundTasks, body=Depends(payload), user=Doctor):
    return forward(request, tasks, user, f"/patients/{uid}?doctor={user['id']}", body)


@app.delete("/api/users/patients/{uid}")
def delete_patient(uid: int, request: Request, tasks: BackgroundTasks, user=Doctor):
    return forward(request, tasks, user, f"/patients/{uid}?doctor={user['id']}", target=uid)


@app.get("/api/users")
def users(request: Request, tasks: BackgroundTasks, user=Admin):
    return forward(request, tasks, user, "/users")


@app.put("/api/users/{uid}/profile")
def edit_profile(uid: int, request: Request, tasks: BackgroundTasks, body=Depends(payload), user=Admin):
    return forward(request, tasks, user, f"/users/{uid}/profile", body)


@app.get("/api/users/{uid}/diploma")
def diploma(uid: int, request: Request, tasks: BackgroundTasks, user=Admin):
    return forward(request, tasks, user, f"/users/{uid}/diploma")


@app.patch("/api/users/{uid}")
def change(uid: int, request: Request, tasks: BackgroundTasks, body=Depends(payload), user=Admin):
    not_self(user, uid)
    return forward(request, tasks, user, f"/users/{uid}", {k: body[k] for k in ("active", "status") if k in body})


@app.delete("/api/users/{uid}")
def delete_user(uid: int, request: Request, tasks: BackgroundTasks, user=Admin):
    not_self(user, uid)
    return forward(request, tasks, user, f"/users/{uid}", target=uid)
