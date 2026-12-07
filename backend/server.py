from pymongo import UpdateOne
import re
from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
from io import BytesIO
import openpyxl
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
SECRET_KEY = os.environ['JWT_SECRET']
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

app = FastAPI()

# CORS must be configured before routes
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter(prefix="/api")

# Models
class UserPermissions(BaseModel):
    dashboard_view: bool = True
    dizimistas_view: bool = False
    dizimistas_edit: bool = False
    contribuicoes_view: bool = False
    contribuicoes_edit: bool = False
    relatorios_view: bool = False
    relatorios_edit: bool = False
    fluxo_caixa_view: bool = False
    fluxo_caixa_edit: bool = False

class UserBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    name: str
    role: str = "user"  # admin or user
    permissions: UserPermissions = Field(default_factory=UserPermissions)
    active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class UserCreate(BaseModel):
    username: str
    password: str
    name: str
    role: str = "user"
    permissions: Optional[UserPermissions] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    permissions: Optional[UserPermissions] = None
    active: Optional[bool] = None

class UserLogin(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class DizimistaBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nome: str
    telefone: str = ""
    telefone_residencial: str = ""
    email: str = ""
    logradouro: str = ""
    numero: str = ""
    complemento: str = ""
    cep: str = ""
    data_nascimento: str = ""
    estado_civil: str = ""  # Solteiro, Casado, Outros
    nome_conjuge: str = ""  # Nome do cônjuge (quando casado)
    nota: str = "Novo"  # Atualizar, Novo, OK
    status: str = "Ativo"  # Ativo, Pendente, Inativo
    modo_contribuicao: str = ""  # PIX, Envelope, Depósito
    mes_contribuicao: str = ""  # Mês preferencial de contribuição
    comunicacao: str = ""  # WhatsApp, Correio, E-mail
    valor_dizimo: float = 0.0
    carne_numero: str = ""
    data_cadastro: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    ultima_contribuicao: str = ""

class DizimistaCreate(BaseModel):
    nome: str
    telefone: str = ""
    telefone_residencial: str = ""
    email: str = ""
    logradouro: str = ""
    numero: str = ""
    complemento: str = ""
    cep: str = ""
    data_nascimento: str = ""
    estado_civil: str = ""
    nome_conjuge: str = ""
    nota: str = "Novo"
    status: str = "Ativo"
    modo_contribuicao: str = ""
    mes_contribuicao: str = ""
    comunicacao: str = ""
    valor_dizimo: float = 0.0
    carne_numero: str = ""

class DizimistaUpdate(BaseModel):
    nome: Optional[str] = None
    telefone: Optional[str] = None
    telefone_residencial: Optional[str] = None
    email: Optional[str] = None
    logradouro: Optional[str] = None
    numero: Optional[str] = None
    complemento: Optional[str] = None
    cep: Optional[str] = None
    data_nascimento: Optional[str] = None
    estado_civil: Optional[str] = None
    nome_conjuge: Optional[str] = None
    nota: Optional[str] = None
    status: Optional[str] = None
    modo_contribuicao: Optional[str] = None
    mes_contribuicao: Optional[str] = None
    comunicacao: Optional[str] = None
    valor_dizimo: Optional[float] = None
    carne_numero: Optional[str] = None

class ContribuicaoBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    dizimista_id: str
    dizimista_nome: str = ""  # Para facilitar visualização
    valor: float
    data: str = Field(default_factory=lambda: datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    mes_referencia: str = ""  # Mês de referência da contribuição
    meio: str = ""  # Envelope, Pix/Depósito, Presencial
    carne_numero: str = ""
    parcela: int = 0  # 1 a 10

class ContribuicaoCreate(BaseModel):
    dizimista_id: str
    valor: float
    data: Optional[str] = None
    mes_referencia: str = ""
    meio: str = ""
    carne_numero: str = ""
    parcela: int = 0

class ContribuicaoUpdate(BaseModel):
    valor: Optional[float] = None
    data: Optional[str] = None
    mes_referencia: Optional[str] = None
    meio: Optional[str] = None
    carne_numero: Optional[str] = None
    parcela: Optional[int] = None

class ValorMensalBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    mes: int  # 1-12
    ano: int
    valor: float
    observacao: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ValorMensalCreate(BaseModel):
    mes: int
    ano: int
    valor: float
    observacao: str = ""

class ValorMensalUpdate(BaseModel):
    valor: Optional[float] = None
    observacao: Optional[str] = None

# Fluxo de Caixa
class FluxoCaixaBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    tipo: str  # "caixa" | "previsao" | "pagamento"
    descricao: str = ""
    valor: float = 0.0
    data: str = Field(default_factory=lambda: datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    # Caixa
    movimento: str = ""  # "Entrada" | "Saída"
    # Previsao
    periodo: str = ""  # ex: "1ª Quinzena - Maio/2026"
    quinzena: int = 0  # 1 ou 2
    mes: int = 0
    ano: int = 0
    # Pagamento
    categoria: str = ""  # Empreiteira, Arquitetas, Material Construção, Acabamentos, Marmoraria, Marceneiro, Som, Eletricista, Outros
    fornecedor: str = ""
    pago: bool = False
    observacao: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class FluxoCaixaCreate(BaseModel):
    tipo: str
    descricao: str = ""
    valor: float = 0.0
    data: Optional[str] = None
    movimento: str = ""
    periodo: str = ""
    quinzena: int = 0
    mes: int = 0
    ano: int = 0
    categoria: str = ""
    fornecedor: str = ""
    pago: bool = False
    observacao: str = ""

class FluxoCaixaUpdate(BaseModel):
    descricao: Optional[str] = None
    valor: Optional[float] = None
    data: Optional[str] = None
    movimento: Optional[str] = None
    periodo: Optional[str] = None
    quinzena: Optional[int] = None
    mes: Optional[int] = None
    ano: Optional[int] = None
    categoria: Optional[str] = None
    fornecedor: Optional[str] = None
    pago: Optional[bool] = None
    observacao: Optional[str] = None

# Fluxo Quinzenal (matriz tipo planilha)
class FluxoQuinzenal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    data: str  # YYYY-MM-DD (data da quinzena)
    saldo_inicial: float = 0.0  # usado apenas na primeira quinzena
    # Entradas
    doacoes: float = 0.0
    eventos: float = 0.0
    previsao_devoto: float = 0.0
    # Pagamentos
    empreiteira: float = 0.0
    som: float = 0.0
    marmoraria: float = 0.0
    mat_construcao: float = 0.0
    acabamento: float = 0.0
    pintura: float = 0.0
    marceneiro: float = 0.0
    cruz_iluminacao: float = 0.0
    outros: float = 0.0
    observacao: str = ""

class FluxoQuinzenalCreate(BaseModel):
    data: str
    saldo_inicial: float = 0.0
    doacoes: float = 0.0
    eventos: float = 0.0
    previsao_devoto: float = 0.0
    empreiteira: float = 0.0
    som: float = 0.0
    marmoraria: float = 0.0
    mat_construcao: float = 0.0
    acabamento: float = 0.0
    pintura: float = 0.0
    marceneiro: float = 0.0
    cruz_iluminacao: float = 0.0
    outros: float = 0.0
    observacao: str = ""

class FluxoQuinzenalUpdate(BaseModel):
    data: Optional[str] = None
    saldo_inicial: Optional[float] = None
    doacoes: Optional[float] = None
    eventos: Optional[float] = None
    previsao_devoto: Optional[float] = None
    empreiteira: Optional[float] = None
    som: Optional[float] = None
    marmoraria: Optional[float] = None
    mat_construcao: Optional[float] = None
    acabamento: Optional[float] = None
    pintura: Optional[float] = None
    marceneiro: Optional[float] = None
    cruz_iluminacao: Optional[float] = None
    outros: Optional[float] = None
    observacao: Optional[str] = None

# Helper functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")
        user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token inválido")

def check_permission(user: dict, resource: str, action: str) -> bool:
    if user.get("role") == "admin":
        return True
    permissions = user.get("permissions", {})
    key = f"{resource}_{action}"
    return permissions.get(key, False)

# Initialize admin user
@app.on_event("startup")
async def startup_db():
    await db.contribuicoes.create_index("dizimista_id")
    admin = await db.users.find_one({"username": "admin"})
    if not admin:
        admin_user = {
            "id": str(uuid.uuid4()),
            "username": "admin",
            "password": hash_password("admin123"),
            "name": "Administrador",
            "role": "admin",
            "permissions": {
                "dizimistas_view": True,
                "dizimistas_edit": True,
                "relatorios_view": True,
                "relatorios_edit": True,
                "fluxo_caixa_view": True,
                "fluxo_caixa_edit": True
            },
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(admin_user)
        logging.info("Admin user created")

# Auth Routes
@api_router.post("/auth/login", response_model=TokenResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({"username": data.username}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    if not user.get("active", True):
        raise HTTPException(status_code=401, detail="Usuário desativado")
    
    token = create_access_token({"sub": user["id"]})
    user_data = {k: v for k, v in user.items() if k != "password"}
    return TokenResponse(access_token=token, user=user_data)

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user


class ChangePassword(BaseModel):
    current_password: str
    new_password: str


@api_router.post("/auth/change-password")
async def change_password(data: ChangePassword, current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user["id"]}, {"_id": 0, "password": 1})
    if not user or not verify_password(data.current_password, user["password"]):
        raise HTTPException(status_code=400, detail="Senha atual incorreta")
    if len(data.new_password) < 8:
        raise HTTPException(status_code=400, detail="A nova senha deve ter pelo menos 8 caracteres")
    await db.users.update_one({"id": current_user["id"]}, {"$set": {"password": hash_password(data.new_password)}})
    return {"message": "Senha alterada com sucesso"}

# User Management Routes (Admin only)
@api_router.get("/users")
async def list_users(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso negado")
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    return users

@api_router.post("/users")
async def create_user(data: UserCreate, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso negado")
    
    existing = await db.users.find_one({"username": data.username})
    if existing:
        raise HTTPException(status_code=400, detail="Usuário já existe")
    
    permissions = data.permissions.model_dump() if data.permissions else {
        "dizimistas_view": False,
        "dizimistas_edit": False,
        "relatorios_view": False,
        "relatorios_edit": False
    }
    
    user = {
        "id": str(uuid.uuid4()),
        "username": data.username,
        "password": hash_password(data.password),
        "name": data.name,
        "role": data.role,
        "permissions": permissions,
        "active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    user.pop("password", None)
    user.pop("_id", None)
    return user

@api_router.put("/users/{user_id}")
async def update_user(user_id: str, data: UserUpdate, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso negado")
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if "permissions" in update_data and update_data["permissions"]:
        update_data["permissions"] = update_data["permissions"]
    
    if not update_data:
        raise HTTPException(status_code=400, detail="Nenhum dado para atualizar")
    
    result = await db.users.update_one({"id": user_id}, {"$set": update_data})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    return user

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso negado")
    
    if user_id == current_user.get("id"):
        raise HTTPException(status_code=400, detail="Não é possível excluir o próprio usuário")
    
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    return {"message": "Usuário excluído com sucesso"}

@api_router.put("/users/{user_id}/permissions")
async def update_user_permissions(user_id: str, permissions: UserPermissions, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso negado")
    
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"permissions": permissions.model_dump()}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    return user

# Dizimistas Routes
# Excel routes first (before dynamic routes)
@api_router.get("/dizimistas/template/excel")
async def download_template(current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Devotos"
    
    # Header style
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="b91c1c", end_color="b91c1c", fill_type="solid")
    header_align = Alignment(horizontal="center", vertical="center")
    thin_border = Border(
        left=Side(style='thin'), right=Side(style='thin'),
        top=Side(style='thin'), bottom=Side(style='thin')
    )
    
    headers = ["Nome*", "Telefone Celular", "Telefone Residencial", "Email", "Logradouro", "Número", "Complemento", "CEP", "Data Nascimento (DD/MM/AAAA)", "Valor Dízimo"]
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_align
        cell.border = thin_border
        ws.column_dimensions[openpyxl.utils.get_column_letter(col)].width = 18
    
    # Example row
    example = ["João da Silva", "(11) 99999-9999", "(11) 2222-3333", "joao@email.com", "Rua das Flores", "123", "Apto 45", "03456-000", "15/06/1980", "100.00"]
    for col, value in enumerate(example, 1):
        cell = ws.cell(row=2, column=col, value=value)
        cell.border = thin_border
        cell.font = Font(italic=True, color="888888")
    
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=template_devotos.xlsx"}
    )

@api_router.post("/dizimistas/import/excel")
async def import_dizimistas_excel(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para importar devotos")
    
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Arquivo deve ser Excel (.xlsx ou .xls)")
    
    content = await file.read()
    wb = openpyxl.load_workbook(BytesIO(content))
    ws = wb.active
    
    # Read headers and create column mapping
    headers = [str(cell.value or "").strip().lower() for cell in ws[1]]
    
    # Define possible column name variations
    column_aliases = {
        "nome": ["nome", "name", "nome*"],
        "telefone": ["celular", "telefone celular", "telefone", "tel", "tel celular", "phone"],
        "telefone_residencial": ["tel. residencial", "telefone residencial", "tel residencial", "residencial"],
        "email": ["email", "e-mail", "mail"],
        "logradouro": ["logradouro", "endereço", "endereco", "rua", "address"],
        "numero": ["nº", "número", "numero", "num", "n"],
        "complemento": ["complemento", "compl", "apto", "apartamento"],
        "cep": ["cep", "zip", "código postal", "codigo postal"],
        "data_nascimento": ["aniv", "aniversário", "aniversario", "data nascimento", "data nascimento (dd/mm/aaaa)", "nascimento", "birthday"],
        "nota": ["nota", "observação", "observacao", "note"],
        "status": ["status", "situação", "situacao"],
        "comunicacao": ["comunicação", "comunicacao", "contato preferido"],
        "valor_dizimo": ["valor dízimo", "valor dizimo", "valor", "dízimo", "dizimo"],
        "estado_civil": ["estado civil", "civil"],
        "conjuge": ["cônjuge", "conjuge", "spouse"]
    }
    
    # Find column indices
    col_map = {}
    for field, aliases in column_aliases.items():
        for i, header in enumerate(headers):
            if header in aliases:
                col_map[field] = i
                break
    
    def get_cell(row, field, default=""):
        if field in col_map and col_map[field] < len(row):
            val = row[col_map[field]]
            return val if val is not None else default
        return default
    
    novos = []
    errors = []
    
    for row_num, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
        nome = get_cell(row, "nome", "")
        if not nome:  # Skip empty rows
            continue
        
        try:
            # Parse date - handle multiple formats
            data_nasc = ""
            raw_date = get_cell(row, "data_nascimento", "")
            if raw_date:
                if isinstance(raw_date, datetime):
                    data_nasc = raw_date.strftime("%Y-%m-%d")
                else:
                    date_str = str(raw_date).strip()
                    parts = date_str.replace("-", "/").split("/")
                    if len(parts) == 3:
                        # DD/MM/YYYY format
                        data_nasc = f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
                    elif len(parts) == 2:
                        # DD/MM format (assume current year)
                        current_year = datetime.now().year
                        data_nasc = f"{current_year}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
            
            # Parse valor - safely handle non-numeric values
            valor = 0.0
            raw_valor = get_cell(row, "valor_dizimo", "")
            if raw_valor:
                try:
                    valor = float(str(raw_valor).replace(",", ".").replace("R$", "").strip())
                except (ValueError, TypeError):
                    valor = 0.0
            
            # Get nota and status from file or use defaults
            nota_val = str(get_cell(row, "nota", "")).strip()
            status_val = str(get_cell(row, "status", "")).strip()
            comunicacao_val = str(get_cell(row, "comunicacao", "")).strip()
            
            # Validate nota
            valid_notas = ["Novo", "Atualizar", "OK"]
            if nota_val not in valid_notas:
                nota_val = "Novo"
            
            # Validate status
            valid_status = ["Ativo", "Pendente", "Inativo"]
            if status_val not in valid_status:
                status_val = "Ativo"
            
            # Validate comunicacao
            valid_comunicacao = ["WhatsApp", "Correio", "E-mail", ""]
            if comunicacao_val not in valid_comunicacao:
                comunicacao_val = ""
            
            dizimista = {
                "id": str(uuid.uuid4()),
                "nome": str(nome).strip(),
                "telefone": str(get_cell(row, "telefone", "")).strip(),
                "telefone_residencial": str(get_cell(row, "telefone_residencial", "")).strip(),
                "email": str(get_cell(row, "email", "")).strip(),
                "logradouro": str(get_cell(row, "logradouro", "")).strip(),
                "numero": str(get_cell(row, "numero", "")).strip(),
                "complemento": str(get_cell(row, "complemento", "")).strip(),
                "cep": str(get_cell(row, "cep", "")).strip(),
                "data_nascimento": data_nasc,
                "nota": nota_val,
                "status": status_val,
                "comunicacao": comunicacao_val,
                "valor_dizimo": valor,
                "data_cadastro": datetime.now(timezone.utc).isoformat(),
                "ultima_contribuicao": ""
            }
            novos.append(dizimista)
        except Exception as e:
            errors.append(f"Linha {row_num}: {str(e)}")
    
    if novos:
        await db.dizimistas.insert_many(novos)
    return {"imported": len(novos), "errors": errors}

async def attach_pagamentos(dizimistas: list, pendencia: Optional[str] = None) -> list:
    pipeline = [{"$group": {"_id": "$dizimista_id", "total": {"$sum": "$valor"}}}]
    pagos = {r["_id"]: r["total"] for r in await db.contribuicoes.aggregate(pipeline).to_list(100000)}
    for d in dizimistas:
        valor = float(d.get("valor_dizimo") or 0)
        d["total_pago"] = round(float(pagos.get(d.get("id"), 0) or 0), 2)
        d["total_falta"] = round(max(valor - d["total_pago"], 0), 2)
    if pendencia == "pendentes":
        return [d for d in dizimistas if d["total_falta"] > 0]
    if pendencia == "quitados":
        return [d for d in dizimistas if d["total_falta"] == 0]
    return dizimistas

@api_router.get("/dizimistas/export/excel")
async def export_dizimistas_excel(
    status: Optional[str] = None,
    nota: Optional[str] = None,
    mes_aniversario: Optional[int] = None,
    pendencia: Optional[str] = None,
    nome: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    if not check_permission(current_user, "dizimistas", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    await update_all_dizimistas_status()
    
    query = {}
    if status and status != "todos":
        query["status"] = status
    if nota and nota != "todos":
        query["nota"] = nota
    if nome:
        termo = re.escape(nome.strip())
        query["$or"] = [{"nome": {"$regex": termo, "$options": "i"}}, {"carne_numero": {"$regex": termo, "$options": "i"}}]
    
    dizimistas = await db.dizimistas.find(query, {"_id": 0}).sort("nome", 1).to_list(10000)
    
    # Filter by birthday month
    if mes_aniversario:
        filtered = []
        for d in dizimistas:
            if d.get("data_nascimento"):
                try:
                    parts = d["data_nascimento"].split("-")
                    if len(parts) >= 2 and int(parts[1]) == mes_aniversario:
                        filtered.append(d)
                except Exception:
                    pass
        dizimistas = filtered
    
    dizimistas = await attach_pagamentos(dizimistas, pendencia)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Lista de Devotos"
    
    # Header style
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="b91c1c", end_color="b91c1c", fill_type="solid")
    header_align = Alignment(horizontal="center", vertical="center")
    thin_border = Border(
        left=Side(style='thin'), right=Side(style='thin'),
        top=Side(style='thin'), bottom=Side(style='thin')
    )
    
    headers = ["Nome", "Nº Carnê", "Celular", "Tel. Residencial", "Email", "Logradouro", "Nº", "Complemento", "CEP", "Valor", "Pago", "Falta", "Nota", "Status", "Estado Civil", "Cônjuge"]
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_align
        cell.border = thin_border
    
    for letter, width in zip("ABCDEFGHIJKLMNOP", [30, 12, 15, 15, 25, 30, 8, 15, 12, 12, 12, 12, 10, 10, 12, 25]):
        ws.column_dimensions[letter].width = width
    
    for row_num, d in enumerate(dizimistas, 2):
        values = [
            d.get("nome", ""),
            d.get("carne_numero", ""),
            d.get("telefone", ""),
            d.get("telefone_residencial", ""),
            d.get("email", ""),
            d.get("logradouro", d.get("endereco", "")),
            d.get("numero", ""),
            d.get("complemento", ""),
            d.get("cep", ""),
            float(d.get("valor_dizimo") or 0),
            d["total_pago"],
            d["total_falta"],
            d.get("nota", ""),
            d.get("status", "Ativo"),
            d.get("estado_civil", ""),
            d.get("nome_conjuge", "")
        ]
        for col, value in enumerate(values, 1):
            cell = ws.cell(row=row_num, column=col, value=value)
            cell.border = thin_border
            if col in (10, 11, 12):
                cell.number_format = '"R$" #,##0.00'
    
    total_row = len(dizimistas) + 2
    ws.cell(row=total_row, column=1, value=f"TOTAL ({len(dizimistas)} devoto(s))")
    totais = {10: sum(float(d.get("valor_dizimo") or 0) for d in dizimistas), 11: sum(d["total_pago"] for d in dizimistas), 12: sum(d["total_falta"] for d in dizimistas)}
    for col, total in totais.items():
        ws.cell(row=total_row, column=col, value=round(total, 2)).number_format = '"R$" #,##0.00'
    for col in range(1, len(headers) + 1):
        cell = ws.cell(row=total_row, column=col)
        cell.font = header_font
        cell.fill = header_fill
        cell.border = thin_border
    
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    filename = "lista_devotos"
    if status and status != "todos":
        filename += f"_{status}"
    if nota and nota != "todos":
        filename += f"_{nota}"
    if pendencia in ("pendentes", "quitados"):
        filename += f"_{pendencia}"
    if mes_aniversario:
        meses = ["", "janeiro", "fevereiro", "marco", "abril", "maio", "junho", 
                 "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
        filename += f"_aniversario_{meses[mes_aniversario]}"
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}.xlsx"}
    )

@api_router.get("/dizimistas")
async def list_dizimistas(
    nota: Optional[str] = None,
    status: Optional[str] = None,
    mes_aniversario: Optional[int] = None,
    nome: Optional[str] = None,
    pendencia: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    if not check_permission(current_user, "dizimistas", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão para visualizar devotos")
    await update_all_dizimistas_status()
    
    query = {}
    if nota and nota != "todos":
        query["nota"] = nota
    if status and status != "todos":
        query["status"] = status
    if nome:
        termo = re.escape(nome.strip())
        query["$or"] = [{"nome": {"$regex": termo, "$options": "i"}}, {"carne_numero": {"$regex": termo, "$options": "i"}}]
    
    # Buscar dizimistas ordenados por nome (alfabético)
    dizimistas = await db.dizimistas.find(query, {"_id": 0}).sort("nome", 1).to_list(10000)
    
    # Filter by birthday month and sort by day
    if mes_aniversario:
        filtered = []
        for d in dizimistas:
            if d.get("data_nascimento"):
                try:
                    parts = d["data_nascimento"].split("-")
                    if len(parts) >= 2 and int(parts[1]) == mes_aniversario:
                        # Add day for sorting
                        d["_sort_day"] = int(parts[2]) if len(parts) >= 3 else 0
                        filtered.append(d)
                except Exception:
                    pass
        # Sort by day (menor para maior)
        filtered.sort(key=lambda x: x.get("_sort_day", 0))
        # Remove temporary sort field
        for d in filtered:
            d.pop("_sort_day", None)
        dizimistas = filtered
    
    return await attach_pagamentos(dizimistas, pendencia)

@api_router.post("/dizimistas")
async def create_dizimista(data: DizimistaCreate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para criar devotos")
    
    # Verificar se já existe dizimista com o mesmo nome (case insensitive)
    existing = await db.dizimistas.find_one(
        {"nome": {"$regex": f"^{re.escape(data.nome.strip())}$", "$options": "i"}},
        {"_id": 0}
    )
    if existing:
        raise HTTPException(status_code=400, detail=f"Já existe um devoto com o nome '{data.nome}'")
    
    dizimista = DizimistaBase(**data.model_dump()).model_dump()
    await db.dizimistas.insert_one(dizimista)
    dizimista.pop("_id", None)
    return dizimista

@api_router.put("/dizimistas/{dizimista_id}")
async def update_dizimista(dizimista_id: str, data: DizimistaUpdate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para editar devotos")
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="Nenhum dado para atualizar")
    
    result = await db.dizimistas.update_one({"id": dizimista_id}, {"$set": update_data})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Devoto não encontrado")
    
    dizimista = await db.dizimistas.find_one({"id": dizimista_id}, {"_id": 0})
    return dizimista

@api_router.delete("/dizimistas/{dizimista_id}")
async def delete_dizimista(dizimista_id: str, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para excluir devotos")
    
    result = await db.dizimistas.delete_one({"id": dizimista_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Devoto não encontrado")
    return {"message": "Devoto excluído com sucesso"}

# Contribuicoes Routes
@api_router.get("/contribuicoes")
async def list_contribuicoes(
    dizimista_id: Optional[str] = None,
    mes_referencia: Optional[str] = None,
    data_inicio: Optional[str] = None,
    data_fim: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    if not check_permission(current_user, "dizimistas", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão para visualizar contribuições")
    
    query = {}
    if dizimista_id:
        query["dizimista_id"] = dizimista_id
    if mes_referencia and mes_referencia != "todos":
        query["mes_referencia"] = mes_referencia
    
    contribuicoes = await db.contribuicoes.find(query, {"_id": 0}).sort("data", -1).to_list(10000)
    
    # Filter by date range
    if data_inicio:
        contribuicoes = [c for c in contribuicoes if c.get("data", "")[:10] >= data_inicio]
    if data_fim:
        contribuicoes = [c for c in contribuicoes if c.get("data", "")[:10] <= data_fim]
    
    # Add dizimista name to each contribution
    dizimistas = await db.dizimistas.find({}, {"_id": 0, "id": 1, "nome": 1}).to_list(10000)
    diz_map = {d["id"]: d["nome"] for d in dizimistas}
    
    for c in contribuicoes:
        c["dizimista_nome"] = diz_map.get(c.get("dizimista_id"), "Desconhecido")
    
    return contribuicoes

@api_router.post("/contribuicoes")
async def create_contribuicao(data: ContribuicaoCreate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para registrar contribuições")
    
    # Get dizimista name
    dizimista = await db.dizimistas.find_one({"id": data.dizimista_id}, {"_id": 0})
    if not dizimista:
        raise HTTPException(status_code=404, detail="Devoto não encontrado")
    
    contribuicao_data = data.model_dump()
    contribuicao_data["dizimista_nome"] = dizimista.get("nome", "")
    
    if not contribuicao_data.get("data"):
        contribuicao_data["data"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    contribuicao = ContribuicaoBase(**contribuicao_data).model_dump()
    await db.contribuicoes.insert_one(contribuicao)
    contribuicao.pop("_id", None)
    
    # Update dizimista status to Ativo and ultima_contribuicao
    await db.dizimistas.update_one(
        {"id": data.dizimista_id},
        {"$set": {"ultima_contribuicao": contribuicao_data["data"]}}
    )
    
    return contribuicao

@api_router.put("/contribuicoes/{contribuicao_id}")
async def update_contribuicao(contribuicao_id: str, data: ContribuicaoUpdate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para editar contribuições")
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="Nenhum dado para atualizar")
    
    result = await db.contribuicoes.update_one({"id": contribuicao_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Contribuição não encontrada")
    
    updated = await db.contribuicoes.find_one({"id": contribuicao_id}, {"_id": 0})
    return updated

@api_router.delete("/contribuicoes/{contribuicao_id}")
async def delete_contribuicao(contribuicao_id: str, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "dizimistas", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para excluir contribuições")
    
    result = await db.contribuicoes.delete_one({"id": contribuicao_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contribuição não encontrada")
    
    return {"message": "Contribuição excluída"}

# Status automático: Inativo (valor 0), Pendente (60 dias sem contribuição), Ativo (demais)
DIAS_PENDENTE = 60


def _parse_date(value: str):
    try:
        return datetime.fromisoformat(str(value)[:10]).date()
    except (ValueError, TypeError):
        return None


def calcular_status(d: dict, ultima, total_pago: float, hoje) -> str:
    valor = float(d.get("valor_dizimo") or 0)
    if valor <= 0.01 or total_pago <= 0:
        return "Inativo"
    if total_pago >= valor:
        return "Ativo"
    if ultima and (hoje - ultima).days > DIAS_PENDENTE:
        return "Pendente"
    return "Ativo"


async def update_all_dizimistas_status():
    hoje = datetime.now(timezone.utc).date()
    pipeline = [{"$group": {"_id": "$dizimista_id", "ultima": {"$max": "$data"}, "total": {"$sum": "$valor"}}}]
    agg = {r["_id"]: r async for r in db.contribuicoes.aggregate(pipeline)}
    dizimistas = await db.dizimistas.find({}, {"_id": 0, "id": 1, "valor_dizimo": 1, "created_at": 1, "status": 1}).to_list(100000)
    ops = []
    for d in dizimistas:
        info = agg.get(d.get("id"), {})
        novo = calcular_status(d, _parse_date(info.get("ultima")), float(info.get("total") or 0), hoje)
        if d.get("status") != novo:
            ops.append(UpdateOne({"id": d["id"]}, {"$set": {"status": novo}}))
    if ops:
        await db.dizimistas.bulk_write(ops, ordered=False)

@api_router.post("/dizimistas/atualizar-status")
async def trigger_status_update(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Apenas administradores podem atualizar status")
    
    await update_all_dizimistas_status()
    return {"message": "Status dos devotos atualizado com sucesso"}

# Relatorios Routes
@api_router.get("/relatorios/resumo")
async def get_resumo(
    mes_inicio: Optional[str] = None,
    ano_inicio: Optional[str] = None,
    mes_fim: Optional[str] = None,
    ano_fim: Optional[str] = None,
    status: Optional[str] = None,
    nota: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    if not check_permission(current_user, "relatorios", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão para visualizar relatórios")
    await update_all_dizimistas_status()
    
    # Get dizimistas with optional filters
    diz_query = {}
    if status and status != "todos":
        diz_query["status"] = status
    if nota and nota != "todos":
        diz_query["nota"] = nota
    
    campos = {"_id": 0, "id": 1, "status": 1, "nota": 1, "valor_dizimo": 1}
    all_dizimistas = await db.dizimistas.find({}, campos).to_list(100000)
    dizimistas = [d for d in all_dizimistas if all(d.get(k) == v for k, v in diz_query.items())]
    dizimistas_ids = set(d["id"] for d in dizimistas)
    total_dizimistas = len(dizimistas)
    
    dizimistas_ativos = len([d for d in all_dizimistas if d.get("status") == "Ativo"])
    dizimistas_pendentes = len([d for d in all_dizimistas if d.get("status") == "Pendente"])
    dizimistas_inativos = len([d for d in all_dizimistas if d.get("status") == "Inativo"])
    valor_inativos = round(sum(float(d.get("valor_dizimo") or 0) for d in all_dizimistas if d.get("status") == "Inativo"), 2)
    pendentes = await attach_pagamentos([dict(d) for d in all_dizimistas if d.get("status") == "Pendente"])
    valor_pendentes = round(sum(d["total_falta"] for d in pendentes), 2)
    total_geral = len(all_dizimistas)
    
    # Calculate total from dizimistas valor_dizimo
    total_valor_dizimo = sum(d.get("valor_dizimo", 0) for d in all_dizimistas if d.get("status") == "Ativo")
    
    # Get contributions
    contribuicoes = await db.contribuicoes.find({}, {"_id": 0, "dizimista_id": 1, "data": 1, "valor": 1, "mes_referencia": 1}).to_list(100000)
    valores_mensais = await db.valores_mensais.find({}, {"_id": 0}).to_list(10000)
    
    # Filter contributions by dizimista (if status/nota filters applied)
    if status or nota:
        contribuicoes = [c for c in contribuicoes if c.get("dizimista_id") in dizimistas_ids]
    
    # Filter by period
    if ano_inicio and mes_inicio:
        data_inicio = f"{ano_inicio}-{mes_inicio.zfill(2)}"
        contribuicoes = [c for c in contribuicoes if c.get("data", "")[:7] >= data_inicio]
        valores_mensais = [v for v in valores_mensais if f"{v.get('ano')}-{str(v.get('mes')).zfill(2)}" >= data_inicio]
    
    if ano_fim and mes_fim:
        data_fim = f"{ano_fim}-{mes_fim.zfill(2)}"
        contribuicoes = [c for c in contribuicoes if c.get("data", "")[:7] <= data_fim]
        valores_mensais = [v for v in valores_mensais if f"{v.get('ano')}-{str(v.get('mes')).zfill(2)}" <= data_fim]
    
    total_contribuicoes = sum(c.get("valor", 0) for c in contribuicoes)
    total_valores_mensais = sum(v.get("valor", 0) for v in valores_mensais)
    
    # Total arrecadado = soma dos valores de dízimo + contribuições registradas + valores mensais
    total_arrecadado = total_valor_dizimo + total_contribuicoes + total_valores_mensais
    
    # Monthly breakdown
    monthly = {}
    for c in contribuicoes:
        data = c.get("data", "")[:7]
        if data:
            monthly[data] = monthly.get(data, 0) + c.get("valor", 0)
    
    for v in valores_mensais:
        key = f"{v.get('ano')}-{str(v.get('mes')).zfill(2)}"
        monthly[key] = monthly.get(key, 0) + v.get("valor", 0)
    
    return {
        "total_dizimistas": total_geral,
        "dizimistas_ativos": dizimistas_ativos,
        "dizimistas_pendentes": dizimistas_pendentes,
        "dizimistas_inativos": dizimistas_inativos,
        "valor_inativos": valor_inativos,
        "valor_pendentes": valor_pendentes,
        "total_arrecadado": total_arrecadado,
        "total_valor_dizimo": total_valor_dizimo,
        "total_contribuicoes": len(contribuicoes),
        "por_mes": monthly
    }

@api_router.get("/relatorios/contribuicoes")
async def get_relatorio_contribuicoes(
    mes_inicio: Optional[str] = None,
    ano_inicio: Optional[str] = None,
    mes_fim: Optional[str] = None,
    ano_fim: Optional[str] = None,
    status: Optional[str] = None,
    nota: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    if not check_permission(current_user, "relatorios", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão para visualizar relatórios")
    
    # Get all contributions
    contribuicoes = await db.contribuicoes.find({}, {"_id": 0}).to_list(10000)
    
    # Get dizimistas with status and nota
    dizimistas = await db.dizimistas.find({}, {"_id": 0}).to_list(10000)
    dizimistas_map = {d["id"]: d for d in dizimistas}
    
    # Filter by period
    if ano_inicio and mes_inicio:
        data_inicio = f"{ano_inicio}-{mes_inicio.zfill(2)}"
        contribuicoes = [c for c in contribuicoes if c.get("data", "")[:7] >= data_inicio]
    
    if ano_fim and mes_fim:
        data_fim = f"{ano_fim}-{mes_fim.zfill(2)}"
        contribuicoes = [c for c in contribuicoes if c.get("data", "")[:7] <= data_fim]
    
    # Filter by status and nota (from dizimista)
    if status or nota:
        filtered = []
        for c in contribuicoes:
            diz = dizimistas_map.get(c.get("dizimista_id"), {})
            if status and diz.get("status") != status:
                continue
            if nota and diz.get("nota") != nota:
                continue
            filtered.append(c)
        contribuicoes = filtered
    
    # Add dizimista info to contributions
    for c in contribuicoes:
        diz = dizimistas_map.get(c.get("dizimista_id"), {})
        c["dizimista_nome"] = diz.get("nome", "Desconhecido")
        c["dizimista_status"] = diz.get("status", "")
        c["dizimista_nota"] = diz.get("nota", "")
    
    return contribuicoes

# Valores Mensais Routes (Historical monthly totals)
@api_router.get("/valores-mensais")
async def list_valores_mensais(current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "relatorios", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão para visualizar valores mensais")
    valores = await db.valores_mensais.find({}, {"_id": 0}).to_list(1000)
    return valores

@api_router.get("/contribuicoes/resumo-por-mes")
async def get_contribuicoes_resumo_por_mes(current_user: dict = Depends(get_current_user)):
    """Retorna o total de contribuições agrupadas por mês de referência"""
    if not check_permission(current_user, "dizimistas", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    
    contribuicoes = await db.contribuicoes.find({}, {"_id": 0}).to_list(10000)
    
    # Agrupar por mês de referência
    resumo = {}
    for contrib in contribuicoes:
        mes_ref = contrib.get("mes_referencia", "")
        if mes_ref:
            if mes_ref not in resumo:
                resumo[mes_ref] = {"total": 0, "quantidade": 0}
            resumo[mes_ref]["total"] += contrib.get("valor", 0)
            resumo[mes_ref]["quantidade"] += 1
    
    return resumo

@api_router.post("/contribuicoes/sincronizar-valores-mensais")
async def sincronizar_contribuicoes_valores_mensais(current_user: dict = Depends(get_current_user)):
    """Sincroniza as contribuições com os valores mensais no relatório"""
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Apenas administradores podem sincronizar")
    
    # Buscar todas as contribuições
    contribuicoes = await db.contribuicoes.find({}, {"_id": 0}).to_list(10000)
    
    # Agrupar por mês/ano de referência
    totais = {}
    for contrib in contribuicoes:
        mes_ref = contrib.get("mes_referencia", "")
        data = contrib.get("data", "")
        
        if mes_ref:
            # Usar mês de referência
            mes = int(mes_ref)
            # Determinar o ano pela data da contribuição
            if data:
                ano = int(data[:4])
            else:
                ano = datetime.now().year
        elif data:
            # Sem mês de referência, usar data da contribuição
            mes = int(data[5:7])
            ano = int(data[:4])
        else:
            continue
        
        key = (mes, ano)
        if key not in totais:
            totais[key] = 0
        totais[key] += contrib.get("valor", 0)
    
    # Atualizar valores mensais
    ops = [
        UpdateOne(
            {"mes": mes, "ano": ano},
            {"$set": {"valor": valor, "observacao": "Atualizado via contribuições"},
             "$setOnInsert": {"id": str(uuid.uuid4()), "created_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
        )
        for (mes, ano), valor in totais.items()
    ]
    if ops:
        await db.valores_mensais.bulk_write(ops, ordered=False)
    atualizados = len(ops)
    
    return {"message": f"{atualizados} meses atualizados com sucesso", "totais": {f"{m}/{a}": v for (m, a), v in totais.items()}}

@api_router.post("/valores-mensais")
async def create_valor_mensal(data: ValorMensalCreate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "relatorios", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para registrar valores mensais")
    
    # Check if already exists for this month/year
    existing = await db.valores_mensais.find_one({"mes": data.mes, "ano": data.ano})
    if existing:
        # Update existing
        await db.valores_mensais.update_one(
            {"mes": data.mes, "ano": data.ano},
            {"$set": {"valor": data.valor, "observacao": data.observacao}}
        )
        updated = await db.valores_mensais.find_one({"mes": data.mes, "ano": data.ano}, {"_id": 0})
        return updated
    
    valor = ValorMensalBase(**data.model_dump()).model_dump()
    await db.valores_mensais.insert_one(valor)
    valor.pop("_id", None)
    return valor

@api_router.put("/valores-mensais/{valor_id}")
async def update_valor_mensal(valor_id: str, data: ValorMensalUpdate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "relatorios", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para editar valores mensais")
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="Nenhum dado para atualizar")
    
    result = await db.valores_mensais.update_one({"id": valor_id}, {"$set": update_data})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Valor mensal não encontrado")
    
    valor = await db.valores_mensais.find_one({"id": valor_id}, {"_id": 0})
    return valor

@api_router.delete("/valores-mensais/{valor_id}")
async def delete_valor_mensal(valor_id: str, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "relatorios", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para excluir valores mensais")
    
    result = await db.valores_mensais.delete_one({"id": valor_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Valor mensal não encontrado")
    return {"message": "Valor mensal excluído com sucesso"}

# Health check
@api_router.get("/health")
async def health_check():
    return {"status": "healthy"}
# Fluxo de Caixa Routes
@api_router.get("/fluxo-caixa")
async def list_fluxo_caixa(
    tipo: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    if not check_permission(current_user, "fluxo_caixa", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão para visualizar fluxo de caixa")
    query = {}
    if tipo and tipo != "todos":
        query["tipo"] = tipo
    items = await db.fluxo_caixa.find(query, {"_id": 0}).sort("data", -1).to_list(10000)
    return items

@api_router.post("/fluxo-caixa")
async def create_fluxo_caixa(data: FluxoCaixaCreate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para registrar fluxo de caixa")
    if data.tipo not in ("caixa", "previsao", "pagamento"):
        raise HTTPException(status_code=400, detail="Tipo inválido")
    payload = data.model_dump()
    if not payload.get("data"):
        payload["data"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    item = FluxoCaixaBase(**payload).model_dump()
    await db.fluxo_caixa.insert_one(item)
    item.pop("_id", None)
    return item

@api_router.put("/fluxo-caixa/{item_id}")
async def update_fluxo_caixa(item_id: str, data: FluxoCaixaUpdate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para editar fluxo de caixa")
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="Nenhum dado para atualizar")
    result = await db.fluxo_caixa.update_one({"id": item_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    item = await db.fluxo_caixa.find_one({"id": item_id}, {"_id": 0})
    return item

@api_router.delete("/fluxo-caixa/{item_id}")
async def delete_fluxo_caixa(item_id: str, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão para excluir fluxo de caixa")
    result = await db.fluxo_caixa.delete_one({"id": item_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    return {"message": "Registro excluído"}

@api_router.get("/fluxo-caixa/resumo/saldo")
async def resumo_saldo(current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    items = await db.fluxo_caixa.find({"tipo": "caixa"}, {"_id": 0}).to_list(10000)
    entradas = sum(i.get("valor", 0) for i in items if i.get("movimento") == "Entrada")
    saidas = sum(i.get("valor", 0) for i in items if i.get("movimento") == "Saída")
    pagamentos = await db.fluxo_caixa.find({"tipo": "pagamento", "pago": True}, {"_id": 0}).to_list(10000)
    total_pago = sum(p.get("valor", 0) for p in pagamentos)
    pagamentos_pendentes = await db.fluxo_caixa.find({"tipo": "pagamento", "pago": False}, {"_id": 0}).to_list(10000)
    total_pendente = sum(p.get("valor", 0) for p in pagamentos_pendentes)
    return {
        "entradas": entradas,
        "saidas": saidas,
        "saldo": entradas - saidas,
        "total_pago": total_pago,
        "total_pendente": total_pendente,
    }


# Fluxo Quinzenal Routes (matriz tipo planilha)
@api_router.get("/fluxo-quinzenal")
async def list_fluxo_quinzenal(current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    items = await db.fluxo_quinzenal.find({}, {"_id": 0}).sort("data", 1).to_list(1000)
    return items

@api_router.post("/fluxo-quinzenal")
async def create_fluxo_quinzenal(data: FluxoQuinzenalCreate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    payload = data.model_dump()
    item = FluxoQuinzenal(**payload).model_dump()
    await db.fluxo_quinzenal.insert_one(item)
    item.pop("_id", None)
    return item

@api_router.put("/fluxo-quinzenal/{item_id}")
async def update_fluxo_quinzenal(item_id: str, data: FluxoQuinzenalUpdate, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="Nenhum dado para atualizar")
    result = await db.fluxo_quinzenal.update_one({"id": item_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    item = await db.fluxo_quinzenal.find_one({"id": item_id}, {"_id": 0})
    return item

@api_router.get("/fluxo-quinzenal/export/excel")
async def export_fluxo_quinzenal(current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "view"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from io import BytesIO

    items = await db.fluxo_quinzenal.find({}, {"_id": 0}).sort("data", 1).to_list(1000)

    wb = Workbook()
    ws = wb.active
    ws.title = "Fluxo de Caixa"

    bold = Font(bold=True)
    header_fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")
    entrada_fill = PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid")
    pagamento_fill = PatternFill(start_color="FCE4D6", end_color="FCE4D6", fill_type="solid")
    saldo_fill = PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid")
    thin = Side(border_style="thin", color="999999")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")

    n = len(items)

    # Row 1: Data + datas
    ws.cell(row=1, column=1, value="Data").font = bold
    ws.cell(row=1, column=1).fill = header_fill
    for i, q in enumerate(items):
        c = ws.cell(row=1, column=2+i, value=q.get("data"))
        c.font = bold
        c.fill = header_fill
        c.alignment = center

    # Row 2: CAIXA
    ws.cell(row=2, column=1, value="CAIXA").font = bold
    for i, q in enumerate(items):
        if i == 0:
            ws.cell(row=2, column=2+i, value=q.get("saldo_inicial", 0))
        else:
            # Reference previous SALDO (row 23)
            prev_col = ws.cell(row=23, column=1+i).coordinate
            ws.cell(row=2, column=2+i, value=f"={prev_col}")

    # Row 4: ENTRADAS header
    ws.cell(row=4, column=1, value="ENTRADAS").font = bold
    ws.cell(row=4, column=1).fill = entrada_fill

    # Rows 5,6,8: Doações, Eventos, Previsão Devoto
    entrada_map = {5: ("Doações", "doacoes"), 6: ("Eventos", "eventos"), 8: ("Previsão Devoto", "previsao_devoto")}
    for row, (label, key) in entrada_map.items():
        ws.cell(row=row, column=1, value=label)
        for i, q in enumerate(items):
            ws.cell(row=row, column=2+i, value=q.get(key, 0))

    # Row 10: PAGAMENTOS header
    ws.cell(row=10, column=1, value="PAGAMENTOS").font = bold
    ws.cell(row=10, column=1).fill = pagamento_fill

    # Rows 11..20: pagamento categories (Cruz=row18 + Iluminação=row19 combined as 'Cruz Iluminação' on row18, row19 reserved for compatibility)
    pagamento_rows = [
        (11, "Empreiteira", "empreiteira"),
        (12, "Som", "som"),
        (13, "Marmoraria", "marmoraria"),
        (14, "Mat Construção", "mat_construcao"),
        (15, "Acabamento", "acabamento"),
        (16, "Pintura", "pintura"),
        (17, "Marceneiro", "marceneiro"),
        (18, "Cruz Iluminação", "cruz_iluminacao"),
        (20, "Outros", "outros"),
    ]
    for row, label, key in pagamento_rows:
        ws.cell(row=row, column=1, value=label)
        for i, q in enumerate(items):
            ws.cell(row=row, column=2+i, value=q.get(key, 0))

    # Row 21: SUM pagamentos
    for i in range(n):
        col_letter = ws.cell(row=11, column=2+i).column_letter
        ws.cell(row=21, column=2+i, value=f"=SUM({col_letter}11:{col_letter}20)").font = bold

    # Row 23: SALDO
    ws.cell(row=23, column=1, value="SALDO").font = bold
    ws.cell(row=23, column=1).fill = saldo_fill
    for i in range(n):
        col_letter = ws.cell(row=2, column=2+i).column_letter
        # SALDO = CAIXA(row2) + Doações(row5) + Eventos(row6) + Previsão(row8) - SUM(row21)
        formula = f"={col_letter}2+{col_letter}5+{col_letter}6+{col_letter}8-{col_letter}21"
        c = ws.cell(row=23, column=2+i, value=formula)
        c.font = bold
        c.fill = saldo_fill

    # Format currency BRL on all numeric cells (rows 2, 5, 6, 8, 11-20, 21, 23)
    money_rows = [2, 5, 6, 8, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 23]
    for r in money_rows:
        for i in range(n):
            cell = ws.cell(row=r, column=2+i)
            cell.number_format = 'R$ #,##0.00'

    # Column widths
    ws.column_dimensions['A'].width = 22
    for i in range(n):
        ws.column_dimensions[ws.cell(row=1, column=2+i).column_letter].width = 14

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=fluxo_caixa.xlsx"}
    )

@api_router.delete("/fluxo-quinzenal/{item_id}")
async def delete_fluxo_quinzenal(item_id: str, current_user: dict = Depends(get_current_user)):
    if not check_permission(current_user, "fluxo_caixa", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    result = await db.fluxo_quinzenal.delete_one({"id": item_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    return {"message": "Registro excluído"}

@api_router.post("/fluxo-quinzenal/gerar")
async def gerar_quinzenas(payload: dict, current_user: dict = Depends(get_current_user)):
    """Gera N quinzenas a partir de uma data inicial (cada 14 dias). 
       Payload: {data_inicial: 'YYYY-MM-DD', quantidade: int, saldo_inicial: float}"""
    if not check_permission(current_user, "fluxo_caixa", "edit"):
        raise HTTPException(status_code=403, detail="Sem permissão")
    from datetime import timedelta
    data_inicial_str = payload.get("data_inicial")
    quantidade = int(payload.get("quantidade", 14))
    saldo_inicial = float(payload.get("saldo_inicial", 0.0))
    if not data_inicial_str:
        raise HTTPException(status_code=400, detail="data_inicial obrigatória")
    dt = datetime.strptime(data_inicial_str, "%Y-%m-%d")
    created = [
        FluxoQuinzenal(
            data=(dt + timedelta(days=14*i)).strftime("%Y-%m-%d"),
            saldo_inicial=saldo_inicial if i == 0 else 0.0
        ).model_dump()
        for i in range(quantidade)
    ]
    if created:
        await db.fluxo_quinzenal.insert_many([dict(c) for c in created])
    return {"created": len(created), "items": created}



app.include_router(api_router)


@app.get("/health")
async def root_health():
    return {"status": "healthy"}

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
