"""
Regression after deployment-readiness fixes: root /health, JWT_SECRET, PyJWTError 401,
bulk_write status recompute, resumo single fetch, import insert_many, quinzenas insert_many,
valores mensais bulk upsert, excel export. All data prefixed 'ZT ' and cleaned by id.
"""
import os
from datetime import date, timedelta
from io import BytesIO

import pytest
import requests
from openpyxl import Workbook, load_workbook

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
TODAY = date.today()


def d(days_ago):
    return (TODAY - timedelta(days=days_ago)).isoformat()


@pytest.fixture(scope="module")
def H():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="module")
def created(H):
    ids = {"diz": [], "contrib": [], "fq": [], "vm": []}
    yield ids
    for c in ids["contrib"]:
        requests.delete(f"{BASE_URL}/api/contribuicoes/{c}", headers=H)
    for x in ids["diz"]:
        requests.delete(f"{BASE_URL}/api/dizimistas/{x}", headers=H)
    for x in ids["fq"]:
        requests.delete(f"{BASE_URL}/api/fluxo-quinzenal/{x}", headers=H)
    for x in ids["vm"]:
        requests.delete(f"{BASE_URL}/api/valores-mensais/{x}", headers=H)


# --- Health ---
def test_root_health_backend_direct():
    r = requests.get("http://localhost:8001/health")
    assert r.status_code == 200 and r.json() == {"status": "healthy"}


def test_api_health():
    r = requests.get(f"{BASE_URL}/api/health")
    assert r.status_code == 200 and r.json()["status"] == "healthy"


# --- Auth ---
def test_login_and_me(H):
    r = requests.get(f"{BASE_URL}/api/auth/me", headers=H)
    assert r.status_code == 200 and r.json()["username"] == "admin"


@pytest.mark.parametrize("tok", ["garbage", "a.b.c", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.badsig"])
def test_invalid_token_401(tok):
    r = requests.get(f"{BASE_URL}/api/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert r.status_code == 401
    assert r.json()["detail"] == "Token inválido"


def test_wrong_password_401():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"username": "admin", "password": "x"})
    assert r.status_code == 401


# --- Status recompute + resumo ---
def _mk(H, created, nome, valor, carne):
    r = requests.post(f"{BASE_URL}/api/dizimistas", headers=H,
                      json={"nome": nome, "valor_dizimo": valor, "carne_numero": carne, "nota": "OK"})
    assert r.status_code == 200, r.text
    created["diz"].append(r.json()["id"])
    return r.json()["id"]


def _pay(H, created, did, valor, data, parcela=1):
    r = requests.post(f"{BASE_URL}/api/contribuicoes", headers=H,
                      json={"dizimista_id": did, "valor": valor, "data": data, "parcela": parcela, "meio": "Pix"})
    assert r.status_code == 200, r.text
    assert "_id" not in r.json()
    created["contrib"].append(r.json()["id"])


def test_status_and_resumo(H, created):
    a = _mk(H, created, "ZT Inativo SemContrib", 120, "ZT901")      # Inativo: no contributions
    b = _mk(H, created, "ZT Inativo Zero", 0, "ZT902")              # Inativo: valor 0
    c = _mk(H, created, "ZT Pendente Antigo", 120, "ZT903")         # Pendente: 40 paid, 90 days ago
    e = _mk(H, created, "ZT Ativo Recente", 120, "ZT904")           # Ativo: partial, recent
    f = _mk(H, created, "ZT Ativo Quitado Antigo", 100, "ZT905")    # Ativo: fully paid, old
    _pay(H, created, b, 10, d(5))
    _pay(H, created, c, 40, d(90))
    _pay(H, created, e, 30, d(10))
    _pay(H, created, f, 60, d(200), 1)
    _pay(H, created, f, 40, d(150), 2)

    r = requests.get(f"{BASE_URL}/api/dizimistas", headers=H)
    assert r.status_code == 200
    m = {x["id"]: x for x in r.json()}
    assert m[a]["status"] == "Inativo"
    assert m[b]["status"] == "Inativo"
    assert m[c]["status"] == "Pendente"
    assert m[e]["status"] == "Ativo"
    assert m[f]["status"] == "Ativo"
    assert m[c]["total_pago"] == 40 and m[c]["total_falta"] == 80
    assert m[f]["total_falta"] == 0

    res = requests.get(f"{BASE_URL}/api/relatorios/resumo", headers=H).json()
    assert res["total_dizimistas"] == 5
    assert res["dizimistas_inativos"] == 2 and res["valor_inativos"] == 120
    assert res["dizimistas_pendentes"] == 1 and res["valor_pendentes"] == 80
    assert res["dizimistas_ativos"] == 2
    assert res["total_contribuicoes"] == 5

    # status/nota filters on resumo
    rp = requests.get(f"{BASE_URL}/api/relatorios/resumo", headers=H, params={"status": "Pendente"}).json()
    assert rp["total_contribuicoes"] == 1
    ra = requests.get(f"{BASE_URL}/api/relatorios/resumo", headers=H, params={"status": "Ativo"}).json()
    assert ra["total_contribuicoes"] == 3
    rn = requests.get(f"{BASE_URL}/api/relatorios/resumo", headers=H, params={"nota": "Novo"}).json()
    assert rn["total_contribuicoes"] == 0

    # list filters
    g = lambda **p: requests.get(f"{BASE_URL}/api/dizimistas", headers=H, params=p).json()
    assert {x["id"] for x in g(status="Pendente")} == {c}
    assert len(g(nota="OK")) == 5
    assert [x["id"] for x in g(nome="ZT903")] == [c]
    assert [x["id"] for x in g(nome="quitado")] == [f]
    assert f not in {x["id"] for x in g(pendencia="pendentes")}
    assert {x["id"] for x in g(pendencia="quitados")} == {b, f}  # valor 0 devoto counts as quitado

    # export
    ex = requests.get(f"{BASE_URL}/api/dizimistas/export/excel", headers=H)
    assert ex.status_code == 200
    ws = load_workbook(BytesIO(ex.content)).active
    hdr = [cl.value for cl in ws[1]]
    for col in ["Nº Carnê", "Valor", "Pago", "Falta"]:
        assert col in hdr
    last = [cl.value for cl in ws[ws.max_row]]
    assert str(last[0]).startswith("TOTAL (5")
    assert last[hdr.index("Valor")] == 460 and last[hdr.index("Pago")] == 180


def test_sync_valores_mensais(H, created):
    before = {v["id"] for v in requests.get(f"{BASE_URL}/api/valores-mensais", headers=H).json()}
    r = requests.post(f"{BASE_URL}/api/contribuicoes/sincronizar-valores-mensais", headers=H)
    assert r.status_code == 200, r.text
    assert "meses atualizados com sucesso" in r.json()["message"]
    assert abs(sum(r.json()["totais"].values()) - 180) < 0.01
    after = requests.get(f"{BASE_URL}/api/valores-mensais", headers=H).json()
    new = [v for v in after if v["id"] not in before]
    created["vm"].extend(v["id"] for v in new)
    assert all("_id" not in v for v in after)
    assert len(new) == len(r.json()["totais"])
    # idempotent: second sync does not duplicate
    requests.post(f"{BASE_URL}/api/contribuicoes/sincronizar-valores-mensais", headers=H)
    assert len(requests.get(f"{BASE_URL}/api/valores-mensais", headers=H).json()) == len(after)


def test_import_excel(H, created):
    wb = Workbook()
    ws = wb.active
    ws.append(["Nome", "Valor"])
    ws.append(["ZT Import Um", 50])
    ws.append(["ZT Import Dois", "75,5"])
    buf = BytesIO()
    wb.save(buf)
    r = requests.post(f"{BASE_URL}/api/dizimistas/import/excel", headers=H,
                      files={"file": ("zt.xlsx", buf.getvalue(),
                                      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")})
    assert r.status_code == 200, r.text
    assert r.json()["imported"] == 2 and r.json()["errors"] == []
    lst = requests.get(f"{BASE_URL}/api/dizimistas", headers=H, params={"nome": "ZT Import"}).json()
    created["diz"].extend(x["id"] for x in lst)
    vals = {x["nome"]: x["valor_dizimo"] for x in lst}
    assert vals == {"ZT Import Um": 50, "ZT Import Dois": 75.5}
    assert all(x["status"] == "Inativo" for x in lst)


def test_gerar_quinzenas(H, created):
    r = requests.post(f"{BASE_URL}/api/fluxo-quinzenal/gerar", headers=H,
                      json={"data_inicial": "2026-01-05", "quantidade": 3, "saldo_inicial": 100})
    assert r.status_code == 200, r.text
    body = r.json()
    created["fq"].extend(i["id"] for i in body["items"])
    assert body["created"] == 3
    assert [i["data"] for i in body["items"]] == ["2026-01-05", "2026-01-19", "2026-02-02"]
    assert body["items"][0]["saldo_inicial"] == 100 and body["items"][1]["saldo_inicial"] == 0
    assert all("_id" not in i for i in body["items"])
    ids = {i["id"] for i in requests.get(f"{BASE_URL}/api/fluxo-quinzenal", headers=H).json()}
    assert set(created["fq"]) <= ids
