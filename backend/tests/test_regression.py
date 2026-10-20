"""
Regression tests after code-review (non-functional) changes.
Covers: health, auth, dizimistas, contribuicoes, fluxo-quinzenal (CRUD + Excel export).
"""
import os
import pytest
import requests
from io import BytesIO
from openpyxl import load_workbook

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")


@pytest.fixture(scope="session")
def auth_headers():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


# ---------------- Health ----------------
def test_health():
    r = requests.get(f"{BASE_URL}/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "healthy"


# ---------------- Auth ----------------
def test_admin_login_returns_jwt():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data and len(data["access_token"]) > 10
    assert data["user"]["role"] == "admin"


# ---------------- Dizimistas ----------------
def test_list_dizimistas(auth_headers):
    r = requests.get(f"{BASE_URL}/api/dizimistas", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_create_dizimista_with_new_fields(auth_headers):
    payload = {
        "nome": "TEST_Reg_Devoto",
        "telefone": "(11) 90000-0000",
        "email": "test_reg@teste.com",
        "logradouro": "Rua das Flores",
        "numero": "123",
        "complemento": "Apto 2",
        "cep": "01000-000",
        "carne_numero": "C-999",
        "valor_dizimo": 150.0,
    }
    r = requests.post(f"{BASE_URL}/api/dizimistas", json=payload, headers=auth_headers)
    assert r.status_code == 200, r.text
    data = r.json()
    for k, v in payload.items():
        assert data.get(k) == v, f"{k}: expected {v} got {data.get(k)}"
    # cleanup
    requests.delete(f"{BASE_URL}/api/dizimistas/{data['id']}", headers=auth_headers)


# ---------------- Contribuicoes ----------------
def test_list_contribuicoes(auth_headers):
    r = requests.get(f"{BASE_URL}/api/contribuicoes", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_create_contribuicao_with_new_fields(auth_headers):
    # First create a dizimista
    d = requests.post(f"{BASE_URL}/api/dizimistas",
                      json={"nome": "TEST_Reg_Contrib", "carne_numero": "C-888"},
                      headers=auth_headers).json()
    payload = {
        "dizimista_id": d["id"],
        "valor": 100.0,
        "data": "2026-01-15",
        "forma_pagamento": "PIX",
        "carne_numero": "C-888",
        "parcela": 3,
    }
    r = requests.post(f"{BASE_URL}/api/contribuicoes", json=payload, headers=auth_headers)
    assert r.status_code == 200, r.text
    cdata = r.json()
    assert cdata["carne_numero"] == "C-888"
    assert cdata["parcela"] == 3
    # cleanup
    requests.delete(f"{BASE_URL}/api/contribuicoes/{cdata['id']}", headers=auth_headers)
    requests.delete(f"{BASE_URL}/api/dizimistas/{d['id']}", headers=auth_headers)


# ---------------- Fluxo Quinzenal ----------------
def test_list_fluxo_quinzenal(auth_headers):
    r = requests.get(f"{BASE_URL}/api/fluxo-quinzenal", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_create_update_delete_fluxo_quinzenal(auth_headers):
    # Create
    r = requests.post(f"{BASE_URL}/api/fluxo-quinzenal",
                     json={"data": "2099-12-15", "doacoes": 500.0},
                     headers=auth_headers)
    assert r.status_code == 200, r.text
    item = r.json()
    item_id = item["id"]
    assert item["doacoes"] == 500.0

    # Update doacoes
    r2 = requests.put(f"{BASE_URL}/api/fluxo-quinzenal/{item_id}",
                     json={"doacoes": 1234.56},
                     headers=auth_headers)
    assert r2.status_code == 200, r2.text
    assert r2.json()["doacoes"] == 1234.56

    # Verify persistence via GET list
    lst = requests.get(f"{BASE_URL}/api/fluxo-quinzenal", headers=auth_headers).json()
    found = [x for x in lst if x["id"] == item_id]
    assert found and found[0]["doacoes"] == 1234.56

    # Delete
    rd = requests.delete(f"{BASE_URL}/api/fluxo-quinzenal/{item_id}", headers=auth_headers)
    assert rd.status_code == 200


def test_fluxo_quinzenal_export_excel(auth_headers):
    r = requests.get(f"{BASE_URL}/api/fluxo-quinzenal/export/excel", headers=auth_headers)
    assert r.status_code == 200
    ct = r.headers.get("content-type", "")
    assert "spreadsheetml" in ct
    wb = load_workbook(BytesIO(r.content))
    ws = wb.active
    assert ws.max_row == 23, f"expected 23 rows, got {ws.max_row}"
