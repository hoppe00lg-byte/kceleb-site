#!/usr/bin/env python3
"""K-CELEB 사이트 빌드 + Cloudflare Pages(D1 포함) 배포 도구.

사용:
  python3 tools/build.py build          # build/ 폴더 생성 (_worker.js 주입 포함)
  python3 tools/build.py setup          # D1 데이터베이스 생성 + Pages 바인딩/환경변수 설정
  python3 tools/build.py deploy         # build/ 폴더를 Pages 프로젝트 kceleb 로 배포
  python3 tools/build.py all --password '...'   # build → setup → deploy

토큰: /workspace/.secrets/cf-api-token  (Cloudflare API 토큰, Pages/D1 Edit)
"""
import hashlib
import json
import os
import re
import shutil
import sys
import time
import uuid

import requests

WORKSPACE = "/workspace"
SITE = os.path.join(WORKSPACE, "work/kceleb-site")
BUILD = os.path.join(SITE, "build")
TOKEN_FILE = os.path.join(WORKSPACE, ".secrets/cf-api-token")
ACCOUNT = "5c360844b10f8a660dd22a620c0b3909"
PROJECT = "kceleb"
DB_NAME = "kceleb-store"
API = "https://api.cloudflare.com/client/v4"

EXCLUDE_DIRS = {".git", "_dev", "_src", "tools", "build", "node_modules"}
EXCLUDE_FILES = {"README.md", ".DS_Store", "DEPLOY.md"}

KOREAN = {
    "p1": ("로즈 글로우 앰플", "장미수 기반의 가벼운 앰플이 72시간 동안 수분을 채우고 피부 속에서 은은하게 빛나는 광채를 남깁니다."),
    "p2": ("쌀 효소 클렌저", "고운 쌀가루가 각질과 선크림 잔여물을 자극 없이 씻어내 피부를 매끈하고 편안하게 합니다."),
    "p3": ("세라마이드 배리어 크림", "다섯 가지 세라마이드가 밤새 지친 피부 장벽을 탄탄하게 되살리는 리치 크림입니다."),
    "p4": ("벨벳 립 틴트", "블러 효과의 밀착 틴트로 MLBB 로즈 컬러가 각질 부각 없이 자연스럽게 스며듭니다."),
    "p5": ("퍼펙트 쿠션 SPF50+", "가볍게 겹쳐도 뭉치지 않는 세미매트 쿠션, SPF50+ PA+++, 리필 포함입니다."),
    "p6": ("데일리 시트 마스크 10매 세트", "앰플을 머금은 마스크 10매, 수분·진정·미백 3종으로 5분 만에 피부를 정돈합니다."),
    "p7": ("스칼프 밸런스 샴푸", "약산성 포뮬러에 멘톨과 판테놀이 더해져 지성 두피의 가려움을 진정시키고 모발은 뻣뻣해지지 않습니다."),
    "p8": ("시어 바디 버터", "휘핑한 시어버터와 스쿠알란을 팔꿈치·무릎·겨울 다리에, 빠르게 스며들어 끈적임이 없습니다."),
    "p9": ("허니버터칩", "달콤하고 짭짤한 한국 편의점 대표 간식, 한 봉지로 멈추기 어렵습니다."),
    "p10": ("컵 떡볶이", "뜨거운 물만 부으면 완성되는 달콤매콤한 고추장 떡볶이, 4분이면 완성됩니다."),
    "p11": ("구름 키링", "손바닥만 한 봉제 키링에 작은 골드 고리, 사진에 늘 담기는 작은 선물입니다."),
    "p12": ("데일리 텀블러 500ml", "이중 스테인리스로 12시간 보냉, 어떤 컵홀더에도 들어갑니다."),
}


def token():
    with open(TOKEN_FILE) as f:
        return f.read().strip()


def headers():
    return {"Authorization": "Bearer " + token(), "content-type": "application/json"}


def seed_json():
    import dukpy
    src = open(os.path.join(SITE, "js/data.js"), encoding="utf-8").read()
    js = "var window={}; var KC = window.KC = {};" + src + "\nJSON.stringify(window.KC.PRODUCTS);"
    products = json.loads(dukpy.evaljs(js))
    out = []
    for i, p in enumerate(products):
        ko = KOREAN.get(p["id"], (p["name"].get("en", p["id"]), ""))
        out.append({
            "id": p["id"],
            "img": p["img"],
            "cat": p["cat"],
            "concerns": p.get("concerns", []),
            "price": p["price"],
            "was": p.get("was", 0),
            "stock": 50,
            "best": bool(p.get("best")),
            "deal": bool(p.get("deal")),
            "size": p.get("size", ""),
            "rat": p.get("rat", 5),
            "rev": p.get("rev", 0),
            "sort": i,
            "name": dict(p["name"], ko=ko[0]),
            "desc": dict(p["desc"], ko=ko[1]),
        })
    return out


def build():
    if os.path.isdir(BUILD):
        shutil.rmtree(BUILD)
    os.makedirs(BUILD)
    for root, dirs, files in os.walk(SITE):
        dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS and not d.startswith(".")]
        rel = os.path.relpath(root, SITE)
        dest = BUILD if rel == "." else os.path.join(BUILD, rel)
        os.makedirs(dest, exist_ok=True)
        for f in files:
            if f in EXCLUDE_FILES or f.startswith("."):
                continue
            shutil.copy2(os.path.join(root, f), os.path.join(dest, f))

    src = open(os.path.join(SITE, "tools/worker.src.js"), encoding="utf-8").read()
    seed = json.dumps(seed_json(), ensure_ascii=False, separators=(",", ":"))
    if "__SEED_JSON__" not in src:
        raise SystemExit("worker.src.js 에 __SEED_JSON__ 자리표시자가 없습니다")
    if "__ASSET_PATHS__" not in src:
        raise SystemExit("worker.src.js 에 __ASSET_PATHS__ 자리표시자가 없습니다")
    # _worker.js 를 빼고 실제로 배포되는 정적 파일 목록 — 워커가 없는 주소를 404 로 돌려주는 데 씁니다.
    asset_paths = []
    for root, dirs, fs in os.walk(BUILD):
        for f in fs:
            rel = "/" + os.path.relpath(os.path.join(root, f), BUILD).replace(os.sep, "/")
            if rel != "/_worker.js":
                asset_paths.append(rel)
    worker = src.replace("__SEED_JSON__", seed).replace(
        "__ASSET_PATHS__", json.dumps(sorted(asset_paths), ensure_ascii=False, separators=(",", ":")))
    open(os.path.join(BUILD, "_worker.js"), "w", encoding="utf-8").write(worker)

    files = []
    for root, dirs, fs in os.walk(BUILD):
        for f in fs:
            p = os.path.join(root, f)
            rel = "/" + os.path.relpath(p, BUILD).replace(os.sep, "/")
            files.append((rel, p))
    print("빌드 완료: %d개 파일, _worker.js %.1f KB" % (
        len(files), os.path.getsize(os.path.join(BUILD, "_worker.js")) / 1024))
    return files


def ensure_d1():
    r = requests.get(API + "/accounts/%s/d1/database" % ACCOUNT, headers=headers(), timeout=60).json()
    for db in r.get("result") or []:
        if db.get("name") == DB_NAME:
            print("D1 기존 데이터베이스:", db["uuid"])
            return db["uuid"]
    r = requests.post(API + "/accounts/%s/d1/database" % ACCOUNT, headers=headers(),
                      json={"name": DB_NAME}, timeout=60).json()
    if not r.get("success"):
        raise SystemExit("D1 생성 실패: %s" % r)
    print("D1 생성:", r["result"]["uuid"])
    return r["result"]["uuid"]


def get_project():
    r = requests.get(API + "/accounts/%s/pages/projects/%s" % (ACCOUNT, PROJECT), headers=headers(), timeout=60).json()
    if not r.get("success"):
        return None
    return r["result"]


def configure(d1_id, password, session_secret):
    proj = get_project()
    if not proj:
        raise SystemExit("Pages 프로젝트 %s 를 찾을 수 없습니다" % PROJECT)
    cur = (proj.get("deployment_configs") or {}).get("production") or {}
    cur_d1 = cur.get("d1_databases") or {}
    cur_env = cur.get("env_vars") or {}
    cur_d1["DB"] = {"id": d1_id}
    cur_env["ADMIN_PASSWORD"] = {"type": "secret_text", "value": password}
    cur_env["SESSION_SECRET"] = {"type": "secret_text", "value": session_secret}
    body = {
        "deployment_configs": {
            "production": dict(cur, d1_databases=cur_d1, env_vars=cur_env),
            "preview": dict(((proj.get("deployment_configs") or {}).get("preview") or {}),
                            d1_databases=cur_d1, env_vars=cur_env),
        }
    }
    r = requests.patch(API + "/accounts/%s/pages/projects/%s" % (ACCOUNT, PROJECT),
                       headers=headers(), json=body, timeout=60).json()
    if not r.get("success"):
        raise SystemExit("프로젝트 설정 실패: %s" % r)
    print("D1 바인딩(DB) + 환경변수(ADMIN_PASSWORD, SESSION_SECRET) 설정 완료")


def asset_hash(data, path):
    """wrangler 와 동일: blake3(base64(content) + ext).hex()[:32]"""
    import base64
    import blake3
    ext = os.path.splitext(path)[1].lstrip(".")
    payload = base64.b64encode(data).decode() + ext
    return blake3.blake3(payload.encode()).hexdigest()[:32]


def deploy(files):
    """Pages Direct Upload: upload-token → assets/upload → upsert-hashes → deployments"""
    import base64
    import mimetypes

    auth = {"Authorization": "Bearer " + token()}
    up = requests.get(API + "/accounts/%s/pages/projects/%s/upload-token" % (ACCOUNT, PROJECT),
                      headers=auth, timeout=60).json()
    if not up.get("success"):
        raise SystemExit("upload-token 실패: %s" % up.get("errors"))
    jwt = up["result"]["jwt"]

    manifest = {}
    uploads = []
    worker = None
    for rel, path in files:
        data = open(path, "rb").read()
        if rel == "/_worker.js":
            worker = data
            continue
        h = asset_hash(data, path)
        manifest[rel] = h
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        uploads.append({"key": h, "value": base64.b64encode(data).decode(),
                        "metadata": {"contentType": ctype}, "base64": True})

    jw = {"Authorization": "Bearer " + jwt, "content-type": "application/json"}
    for i in range(0, len(uploads), 200):
        r = requests.post("https://api.cloudflare.com/client/v4/pages/assets/upload",
                          headers=jw, json=uploads[i:i + 200], timeout=180).json()
        if not r.get("success"):
            raise SystemExit("asset upload 실패: %s" % r.get("errors"))
        res = r.get("result") or {}
        if res.get("unsuccessful_keys"):
            raise SystemExit("일부 자산 업로드 실패: %s" % res["unsuccessful_keys"])
    r = requests.post("https://api.cloudflare.com/client/v4/pages/assets/upsert-hashes",
                      headers=jw, json={"hashes": list(manifest.values())}, timeout=120).json()
    if not r.get("success"):
        raise SystemExit("upsert-hashes 실패: %s" % r.get("errors"))

    data = {"manifest": json.dumps(manifest), "branch": "main",
            "commit_message": "K-CELEB admin + D1 store %s" % time.strftime("%Y-%m-%d %H:%M")}
    parts = {}
    if worker is not None:
        parts["_worker.js"] = ("_worker.js", worker, "application/javascript+module")
    r = requests.post(API + "/accounts/%s/pages/projects/%s/deployments" % (ACCOUNT, PROJECT),
                      headers=auth, data=data, files=parts, timeout=300)
    try:
        j = r.json()
    except Exception:
        raise SystemExit("배포 응답 해석 실패: HTTP %s %s" % (r.status_code, r.text[:400]))
    if not j.get("success"):
        raise SystemExit("배포 실패: %s" % json.dumps(j.get("errors"), ensure_ascii=False))
    d = j["result"]
    print("배포 완료: %s  (%s)  파일 %d개" % (d.get("url"), d.get("id"), len(manifest)))
    print("상태:", (d.get("latest_stage") or {}).get("status"))
    return d


def main():
    args = sys.argv[1:]
    cmd = args[0] if args else "build"

    def arg(name, default=None):
        if name in args:
            return args[args.index(name) + 1]
        return default

    if cmd in ("build", "all"):
        files = build()
    if cmd in ("setup", "all"):
        d1 = ensure_d1()
        pw = arg("--password") or os.environ.get("KCELEB_ADMIN_PASSWORD")
        if not pw:
            raise SystemExit("--password 또는 KCELEB_ADMIN_PASSWORD 가 필요합니다")
        sec = arg("--session-secret") or os.environ.get("KCELEB_SESSION_SECRET") or uuid.uuid4().hex + uuid.uuid4().hex
        configure(d1, pw, sec)
    if cmd in ("deploy", "all"):
        if cmd == "deploy":
            files = build()
        deploy(files)


if __name__ == "__main__":
    main()
