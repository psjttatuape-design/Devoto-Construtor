import { useState, useEffect, createContext, useContext, useRef, useCallback, useMemo } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { 
  Users, Home, FileText, Settings, LogOut, Menu, X, 
  Plus, Edit, Trash2, Eye, EyeOff, Check, ChevronRight,
  DollarSign, TrendingUp, UserCheck, Church, Calendar, BarChart3,
  Upload, Download, Printer, FileSpreadsheet, Wallet
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Line, ComposedChart, ReferenceLine } from "recharts";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = createContext(null);

const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {
      localStorage.removeItem("token");
      setToken(null);
      delete axios.defaults.headers.common["Authorization"];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token, fetchUser]);

  const login = async (username, password) => {
    const response = await axios.post(`${API}/auth/login`, { username, password });
    const { access_token, user: userData } = response.data;
    localStorage.setItem("token", access_token);
    axios.defaults.headers.common["Authorization"] = `Bearer ${access_token}`;
    setToken(access_token);
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem("token");
    delete axios.defaults.headers.common["Authorization"];
    setToken(null);
    setUser(null);
  };

  const hasPermission = (resource, action) => {
    if (!user) return false;
    if (user.role === "admin") return true;
    return user.permissions?.[`${resource}_${action}`] || false;
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, hasPermission, fetchUser }}>
      {children}
    </AuthContext.Provider>
  );
};

// Protected Route
const ProtectedRoute = ({ children }) => {
  const { token, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Carregando...</div>
      </div>
    );
  }
  
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
};

// Login Page
const LoginPage = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login, token } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (token) navigate("/");
  }, [token, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(username, password);
      toast.success("Bem-vindo!");
      navigate("/");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao fazer login");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div 
        className="login-hero"
        style={{ backgroundImage: `url(https://customer-assets.emergentagent.com/job_retake-flow/artifacts/2j5zjbff_2-corintios-9-7.jpg)` }}
      >
        <div className="login-hero-overlay" />
      </div>
      
      <div className="login-form-container relative">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <div className="flex justify-center mb-4">
              <img 
                src="https://customer-assets.emergentagent.com/job_retake-flow/artifacts/memtsdyr_Altar.jpeg" 
                alt="Altar - Paróquia São Judas Tadeu" 
                className="w-32 h-32 rounded-full object-cover shadow-lg border-4 border-red-600"
              />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-red-800">Paróquia São Judas Tadeu</h1>
            <p className="text-muted-foreground mt-1">Tatuapé - São Paulo</p>
            <img
              src="https://customer-assets.emergentagent.com/job_retake-flow/artifacts/d5pqjk8r_Captura%20de%20tela%202026-05-08%20170636.png"
              alt="Sou Devoto Construtor"
              className="w-full max-w-sm mx-auto mt-4 rounded-md shadow-sm"
            />
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="username">Usuário</Label>
              <Input
                id="username"
                data-testid="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Digite seu usuário"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  data-testid="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            
            <Button 
              type="submit" 
              className="w-full bg-green-600 hover:bg-green-700 text-white" 
              disabled={isLoading}
              data-testid="login-submit"
            >
              {isLoading ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        </div>
        <span
          data-testid="app-version"
          className="absolute bottom-16 right-6 text-sm text-gray-500 font-semibold select-none z-10"
        >
          Vrs 1.7
        </span>
      </div>
    </div>
  );
};

// Sidebar
const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navItems = [
    { path: "/", icon: Home, label: "Painel Geral", show: hasPermission("dashboard", "view") || user?.role === "admin" },
    { path: "/dizimistas", icon: Users, label: "Devotos", show: hasPermission("dizimistas", "view") },
    { path: "/contribuicoes", icon: DollarSign, label: "Contribuições", show: hasPermission("contribuicoes", "view") },
    { path: "/fluxo-caixa", icon: Wallet, label: "Fluxo de Caixa", show: hasPermission("fluxo_caixa", "view") || user?.role === "admin" },
    { path: "/configuracoes", icon: Settings, label: "Configurações", show: user?.role === "admin" },
  ];

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside className={`sidebar ${!isOpen ? 'sidebar-collapsed lg:translate-x-0' : ''}`}>
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <img 
              src="https://customer-assets.emergentagent.com/job_permission-manager-8/artifacts/hr97hygf_Logo%20PSJT.jpg" 
              alt="PSJT" 
              className="w-10 h-10 rounded-full object-cover border-2 border-amber-400"
            />
            <div>
              <h2 className="font-semibold">São Judas Tadeu</h2>
              <p className="text-xs opacity-70">Gestão Devoto Construtor</p>
            </div>
          </div>
          
          <nav className="space-y-1">
            {navItems.filter(item => item.show).map(item => (
              <button
                key={item.path}
                onClick={() => { navigate(item.path); onClose(); }}
                className={`sidebar-link w-full ${location.pathname === item.path ? 'active' : ''}`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </button>
            ))}
          </nav>
        </div>
        
        <div className="absolute bottom-0 left-0 right-0 p-6 border-t border-primary-foreground/10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 bg-primary-foreground/20 rounded-full flex items-center justify-center text-sm font-medium">
              {user?.name?.charAt(0) || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs opacity-70 capitalize">{user?.role}</p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            className="w-full justify-start text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10"
            onClick={handleLogout}
            data-testid="logout-button"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </aside>
    </>
  );
};

// Layout
const Layout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-content">
        <header className="main-header px-6 py-4">
          <div className="flex items-center justify-between">
            <button
              className="lg:hidden p-2 hover:bg-muted rounded-lg"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              data-testid="mobile-menu-toggle"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="lg:hidden" />
          </div>
        </header>
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

const DataHoraAtual = () => {
  const [agora, setAgora] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const data = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  return (
    <div className="text-right rounded-lg border bg-card px-4 py-2" data-testid="painel-data-hora">
      <p className="text-2xl font-bold tabular-nums" data-testid="painel-hora">{agora.toLocaleTimeString("pt-BR")}</p>
      <p className="text-sm text-muted-foreground" data-testid="painel-data">{data.charAt(0).toUpperCase() + data.slice(1)}</p>
    </div>
  );
};

// Dashboard
const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [dizimistas, setDizimistas] = useState([]);
  const [contribuicoes, setContribuicoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtros, setFiltros] = useState({ nota: "", status: "", pendencia: "" });
  const { hasPermission } = useAuth();

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      // Fetch stats
      const statsRes = await axios.get(`${API}/relatorios/resumo`);
      setStats(statsRes.data);

      const contribRes = await axios.get(`${API}/contribuicoes`);
      setContribuicoes(contribRes.data);
      
      // Fetch dizimistas with filters
      let url = `${API}/dizimistas?`;
      if (filtros.nota && filtros.nota !== "todos") url += `nota=${filtros.nota}&`;
      if (filtros.status && filtros.status !== "todos") url += `status=${filtros.status}&`;
      if (filtros.pendencia && filtros.pendencia !== "todos") url += `pendencia=${filtros.pendencia}&`;
      
      const dizRes = await axios.get(url);
      let filteredDizimistas = dizRes.data;
      
      setDizimistas(filteredDizimistas);
    } catch (error) {
      toast.error("Erro ao carregar dados do painel");
    } finally {
      setLoading(false);
    }
  }, [filtros]);

  useEffect(() => {
    if (hasPermission("relatorios", "view")) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [fetchData, hasPermission]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  };

  const temFiltrosAtivos = (filtros.nota && filtros.nota !== "todos") || 
    (filtros.status && filtros.status !== "todos") || 
    (filtros.pendencia && filtros.pendencia !== "todos");

  // Calculate contribution count based on filtered dizimistas
  const contributionCount = dizimistas.length;
  const totalCarnes = dizimistas.reduce((sum, d) => sum + (d.valor_dizimo || 0), 0);
  const idsFiltrados = new Set(dizimistas.map(d => d.id));
  const totalRecebido = contribuicoes
    .filter(c => idsFiltrados.has(c.dizimista_id))
    .reduce((sum, c) => sum + (c.valor || 0), 0);
  const totalAReceber = Math.max(totalCarnes - totalRecebido, 0);
  const percentRecebido = totalCarnes > 0 ? Math.min((totalRecebido / totalCarnes) * 100, 100) : 0;


  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Painel Geral</h1>
            <p className="text-muted-foreground">Visão Geral do Sistema do Devoto Construtor</p>
          </div>
          <DataHoraAtual />
        </div>

        {hasPermission("relatorios", "view") ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="animate-fade-in cursor-pointer transition-[box-shadow,transform] hover:shadow-md hover:-translate-y-0.5" data-testid="card-total" onClick={() => navigate("/dizimistas", { state: { status: "todos" } })} title="Ver todos os devotos">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total Devotos</CardTitle>
                  <Users className="w-4 h-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{loading ? "-" : stats?.total_dizimistas || 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">Cadastrados no sistema · clique para ver</p>
                </CardContent>
              </Card>

              <Card className="animate-fade-in animate-delay-100 cursor-pointer transition-[box-shadow,transform] hover:shadow-md hover:-translate-y-0.5" data-testid="card-ativos" onClick={() => navigate("/dizimistas", { state: { status: "Ativo" } })} title="Ver lista de ativos">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Ativos</CardTitle>
                  <UserCheck className="w-4 h-4 text-green-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-600">{loading ? "-" : stats?.dizimistas_ativos || 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">Total − Pendentes − Inativos · clique para ver</p>
                </CardContent>
              </Card>

              <Card className="animate-fade-in animate-delay-200 cursor-pointer transition-[box-shadow,transform] hover:shadow-md hover:-translate-y-0.5" data-testid="card-pendentes" onClick={() => navigate("/dizimistas", { state: { status: "Pendente" } })} title="Ver lista de pendentes">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Pendentes</CardTitle>
                  <Calendar className="w-4 h-4 text-yellow-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-yellow-600" data-testid="dashboard-pendentes-qtd">{loading ? "-" : stats?.dizimistas_pendentes || 0}</div>
                  <p className="text-sm font-semibold text-yellow-600 mt-1" data-testid="dashboard-pendentes-valor">Ainda devem: {loading ? "-" : formatCurrency(stats?.valor_pendentes || 0)}</p>
                  <p className="text-xs text-muted-foreground mt-1">Pagou, mas está há mais de 60 dias sem pagar · clique para ver</p>
                </CardContent>
              </Card>

              <Card className="animate-fade-in animate-delay-300 cursor-pointer transition-[box-shadow,transform] hover:shadow-md hover:-translate-y-0.5" data-testid="card-inativos" onClick={() => navigate("/dizimistas", { state: { status: "Inativo" } })} title="Ver lista de inativos">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Inativos</CardTitle>
                  <Users className="w-4 h-4 text-red-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-red-600" data-testid="dashboard-inativos-qtd">{loading ? "-" : stats?.dizimistas_inativos || 0}</div>
                  <p className="text-sm font-semibold text-red-600 mt-1" data-testid="dashboard-inativos-valor">Valor total: {loading ? "-" : formatCurrency(stats?.valor_inativos || 0)}</p>
                  <p className="text-xs text-muted-foreground mt-1">Nenhuma parcela paga ou valor até R$ 0,01 · clique para ver</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="animate-fade-in" data-testid="card-contribuicoes">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Contribuições Registradas</CardTitle>
                  <TrendingUp className="w-4 h-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{loading ? "-" : stats?.total_contribuicoes || 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">Registros no sistema</p>
                </CardContent>
              </Card>

              <Card className="animate-fade-in animate-delay-200" data-testid="card-total-carnes">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total dos Carnês</CardTitle>
                  <Wallet className="w-4 h-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold" data-testid="dashboard-total-carnes-valor">{loading ? "-" : formatCurrency(totalCarnes)}</div>
                  <p className="text-xs text-muted-foreground mt-1">{temFiltrosAtivos ? "Devotos filtrados" : "Todos os devotos"}</p>
                </CardContent>
              </Card>
            </div>

            <Card className="animate-fade-in" data-testid="card-previsto-recebido">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="w-5 h-5" />
                  Previsto x Recebido (Carnês)
                </CardTitle>
                <CardDescription>{temFiltrosAtivos ? "Considerando os devotos filtrados" : "Considerando todos os devotos"}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Previsto</p>
                    <p className="text-2xl font-bold" data-testid="dashboard-previsto-valor">{loading ? "-" : formatCurrency(totalCarnes)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Recebido</p>
                    <p className="text-2xl font-bold text-green-600" data-testid="dashboard-recebido-valor">{loading ? "-" : formatCurrency(totalRecebido)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Falta receber</p>
                    <p className="text-2xl font-bold text-red-600" data-testid="dashboard-a-receber-valor">{loading ? "-" : formatCurrency(totalAReceber)}</p>
                  </div>
                </div>
                <div>
                  <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-green-600 transition-[width] duration-700" style={{ width: `${percentRecebido}%` }} data-testid="dashboard-progresso-bar" />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1" data-testid="dashboard-progresso-texto">{percentRecebido.toFixed(1).replace(".", ",")}% recebido</p>
                </div>
              </CardContent>
            </Card>

            {/* Dashboard Filters Section */}
            <Card data-testid="card-filtros-dashboard">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="w-5 h-5" />
                      Filtros de Devotos
                    </CardTitle>
                    <CardDescription>Filtre por status, nota ou pagamento</CardDescription>
                  </div>
                  {temFiltrosAtivos && (
                    <Button variant="ghost" size="sm" onClick={() => setFiltros({ nota: "", status: "", pendencia: "" })}>
                      Limpar Filtros
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Label className="text-sm text-muted-foreground whitespace-nowrap">Filtrar por:</Label>
                  </div>
                  <Select value={filtros.status} onValueChange={(v) => setFiltros({...filtros, status: v})}>
                    <SelectTrigger className="w-[130px]" data-testid="filtro-status-dash">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos Status</SelectItem>
                      <SelectItem value="Ativo">Ativo</SelectItem>
                      <SelectItem value="Pendente">Pendente</SelectItem>
                      <SelectItem value="Inativo">Inativo</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filtros.nota} onValueChange={(v) => setFiltros({...filtros, nota: v})}>
                    <SelectTrigger className="w-[130px]" data-testid="filtro-nota-dash">
                      <SelectValue placeholder="Nota" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todas Notas</SelectItem>
                      <SelectItem value="Novo">Novo</SelectItem>
                      <SelectItem value="Atualizar">Atualizar</SelectItem>
                      <SelectItem value="OK">OK</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filtros.pendencia} onValueChange={(v) => setFiltros({...filtros, pendencia: v})}>
                    <SelectTrigger className="w-[170px]" data-testid="filtro-pendencia-dash">
                      <SelectValue placeholder="Pagamento" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      <SelectItem value="pendentes">Com pendência</SelectItem>
                      <SelectItem value="quitados">Quitados</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Results Card */}
                <div className="mt-6 bg-muted/50 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Devotos encontrados</p>
                      <p className="text-3xl font-bold">{loading ? "-" : contributionCount}</p>
                    </div>
                    {temFiltrosAtivos && (
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Filtros aplicados:</p>
                        <div className="flex gap-2 mt-1">
                          {filtros.status && filtros.status !== "todos" && (
                            <Badge variant="outline">{filtros.status}</Badge>
                          )}
                          {filtros.nota && filtros.nota !== "todos" && (
                            <Badge variant="outline">{filtros.nota}</Badge>
                          )}
                          {filtros.pendencia && filtros.pendencia !== "todos" && (
                            <Badge variant="outline">{filtros.pendencia === "pendentes" ? "Com pendência" : "Quitados"}</Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">Você não tem permissão para visualizar estatísticas.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
};

// Dizimistas Page
const parcelaLabel = (n) => (Number(n) === 1 ? "1 / Única" : n);
const brl = (v) => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (d) => (d && d.split("-").length === 3 ? d.split("-").reverse().join("/") : d || "-");

const ParcelaCard = ({ numero, valorParcela, pagamentos, quitadaUnica, onSelect, selected }) => {
  const paga = pagamentos.length > 0;
  const unica = !paga && quitadaUnica;
  const cor = paga || unica ? "border-green-300 bg-green-50" : "border-dashed bg-muted/30";
  return (
    <button type="button" disabled={!onSelect} onClick={onSelect}
      className={`rounded-lg border p-3 text-sm text-left transition-[box-shadow,transform] ${cor} ${onSelect ? "hover:shadow-md hover:-translate-y-0.5 cursor-pointer" : "cursor-default"} ${selected ? "ring-2 ring-primary" : ""}`}
      data-testid={`ficha-parcela-${numero}`}>
      <div className="flex flex-col items-start gap-1 mb-1">
        <span className="font-semibold whitespace-nowrap">Parcela {parcelaLabel(numero)}</span>
        <Badge variant="outline" className={`whitespace-nowrap ${paga || unica ? "bg-green-100 text-green-700 border-green-300" : "text-muted-foreground"}`}>
          {paga ? "Paga" : unica ? "Quitada (Única)" : "Em aberto"}
        </Badge>
      </div>
      {paga ? pagamentos.map((c) => (
        <p key={c.id} className="text-xs text-green-800">{dataBR(c.data)} · {brl(c.valor)}{c.meio ? ` · ${c.meio}` : ""}</p>
      )) : <p className="text-xs text-muted-foreground">{unica ? "Paga na Parcela 1 / Única" : `Previsto: ${brl(valorParcela)}`}</p>}
    </button>
  );
};

const hojeISO = () => new Date().toISOString().slice(0, 10);

const ParcelaForm = ({ dizimista, parcela, contrib, onSaved, onCancel }) => {
  const [form, setForm] = useState({ data: contrib?.data || hojeISO(), valor: contrib?.valor ?? "", meio: contrib?.meio || "" });
  const [saving, setSaving] = useState(false);

  const salvar = async (e) => {
    e.preventDefault();
    const valor = parseFloat(String(form.valor).replace(",", "."));
    if (!valor || valor <= 0) { toast.error("Informe um valor maior que zero"); return; }
    setSaving(true);
    try {
      const payload = { valor, data: form.data, meio: form.meio, parcela, carne_numero: dizimista.carne_numero || "" };
      if (contrib) await axios.put(`${API}/contribuicoes/${contrib.id}`, payload);
      else await axios.post(`${API}/contribuicoes`, { ...payload, dizimista_id: dizimista.id });
      toast.success(contrib ? "Contribuição alterada" : "Contribuição incluída");
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erro ao salvar contribuição");
    } finally { setSaving(false); }
  };

  const excluir = async () => {
    if (!window.confirm("Excluir esta contribuição?")) return;
    try {
      await axios.delete(`${API}/contribuicoes/${contrib.id}`);
      toast.success("Contribuição excluída");
      onSaved();
    } catch { toast.error("Erro ao excluir contribuição"); }
  };

  return (
    <form onSubmit={salvar} className="rounded-lg border bg-card p-4 space-y-3 animate-fade-in" data-testid="ficha-parcela-form">
      <p className="font-semibold">{contrib ? "Alterar" : "Incluir"} contribuição · Parcela {parcelaLabel(parcela)}</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label>Data</Label>
          <Input type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} required data-testid="ficha-form-data" />
        </div>
        <div className="space-y-1">
          <Label>Valor (R$)</Label>
          <Input type="number" step="0.01" min="0" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} required data-testid="ficha-form-valor" />
        </div>
        <div className="space-y-1">
          <Label>Meio</Label>
          <Select value={form.meio || "nenhum"} onValueChange={(v) => setForm({ ...form, meio: v === "nenhum" ? "" : v })}>
            <SelectTrigger data-testid="ficha-form-meio"><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="nenhum">Selecione</SelectItem>
              <SelectItem value="Envelope">Envelope</SelectItem>
              <SelectItem value="Pix/Depósito">Pix/Depósito</SelectItem>
              <SelectItem value="Presencial">Presencial</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 justify-end">
        {contrib && <Button type="button" variant="ghost" className="text-destructive mr-auto" onClick={excluir} data-testid="ficha-form-excluir">Excluir</Button>}
        <Button type="button" variant="outline" onClick={onCancel} data-testid="ficha-form-cancelar">Cancelar</Button>
        <Button type="submit" disabled={saving} data-testid="ficha-form-salvar">{saving ? "Salvando..." : "Salvar"}</Button>
      </div>
    </form>
  );
};

const DevotoFicha = ({ dizimista, onClose, onChanged, canEdit }) => {
  const [contribs, setContribs] = useState([]);
  const [editando, setEditando] = useState(null);

  const carregar = useCallback(() => {
    if (!dizimista) return;
    axios.get(`${API}/contribuicoes?dizimista_id=${dizimista.id}`)
      .then((r) => setContribs(r.data))
      .catch(() => toast.error("Erro ao carregar parcelas"));
  }, [dizimista]);

  useEffect(() => { carregar(); }, [carregar]);

  if (!dizimista) return null;
  const valor = dizimista.valor_dizimo || 0;
  const valorParcela = valor / 10;
  const totalPago = contribs.reduce((sum, c) => sum + (c.valor || 0), 0);
  const falta = Math.max(valor - totalPago, 0);
  const semParcela = contribs.filter((c) => !c.parcela || c.parcela < 1 || c.parcela > 10);
  const pagoUnica = contribs.filter((c) => c.parcela === 1).reduce((sum, c) => sum + (c.valor || 0), 0);
  const quitadaUnica = valor > 0 && pagoUnica >= valor;
  const endereco = [dizimista.logradouro, dizimista.numero, dizimista.complemento, dizimista.cep].filter(Boolean).join(", ");

  const aoSalvar = () => { setEditando(null); carregar(); onChanged(); };

  return (
    <Dialog open={!!dizimista} onOpenChange={(o) => { if (!o) { setContribs([]); setEditando(null); onClose(); } }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="ficha-devoto-dialog">
        <DialogHeader>
          <DialogTitle data-testid="ficha-devoto-nome">{dizimista.nome}</DialogTitle>
          <DialogDescription>Carnê nº {dizimista.carne_numero || "-"} · {dizimista.status || "Ativo"}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
          <p><span className="text-muted-foreground">Celular:</span> {dizimista.telefone || "-"}</p>
          <p><span className="text-muted-foreground">Tel. Residencial:</span> {dizimista.telefone_residencial || "-"}</p>
          <p><span className="text-muted-foreground">Email:</span> {dizimista.email || "-"}</p>
          <p className="md:col-span-3"><span className="text-muted-foreground">Endereço:</span> {endereco || "-"}</p>
        </div>
        <div className="grid grid-cols-3 gap-3 bg-muted/50 rounded-lg p-3">
          <div><p className="text-xs text-muted-foreground">Valor</p><p className="text-lg font-bold" data-testid="ficha-valor">{brl(valor)}</p></div>
          <div><p className="text-xs text-muted-foreground">Pago</p><p className="text-lg font-bold text-green-600" data-testid="ficha-pago">{brl(totalPago)}</p></div>
          <div><p className="text-xs text-muted-foreground">Falta</p><p className={`text-lg font-bold ${falta > 0 ? "text-red-600" : "text-green-600"}`} data-testid="ficha-falta">{brl(falta)}</p></div>
        </div>
        {canEdit && <p className="text-xs text-muted-foreground">Clique em uma parcela para incluir ou alterar a contribuição.</p>}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
            const pagamentos = contribs.filter((c) => c.parcela === n);
            return (
              <ParcelaCard key={n} numero={n} valorParcela={valorParcela} quitadaUnica={quitadaUnica && n > 1} pagamentos={pagamentos}
                selected={editando?.parcela === n}
                onSelect={canEdit ? () => setEditando({ parcela: n, contrib: pagamentos[0] || null }) : undefined} />
            );
          })}
        </div>
        {editando && (
          <ParcelaForm key={`${editando.parcela}-${editando.contrib?.id || "novo"}`} dizimista={dizimista} parcela={editando.parcela}
            contrib={editando.contrib} onSaved={aoSalvar} onCancel={() => setEditando(null)} />
        )}
        {semParcela.length > 0 && (
          <div className="text-sm" data-testid="ficha-sem-parcela">
            <p className="font-medium mb-1">Contribuições sem parcela informada</p>
            {semParcela.map((c) => <p key={c.id} className="text-xs text-muted-foreground">{dataBR(c.data)} · {brl(c.valor)}{c.meio ? ` · ${c.meio}` : ""}</p>)}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

const DizimistasPage = () => {
  const [dizimistas, setDizimistas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [editingDizimista, setEditingDizimista] = useState(null);
  const [formData, setFormData] = useState({ 
    nome: "", telefone: "", email: "", 
    logradouro: "", numero: "", complemento: "", cep: "",
    carne_numero: "", valor_dizimo: 0,
    nota: "Novo", status: "Ativo"
  });
  const location = useLocation();
  const [filtros, setFiltros] = useState({ nota: "", status: location.state?.status || "", nome: "", pendencia: "" });
  const [fichaDevoto, setFichaDevoto] = useState(null);
  useEffect(() => {
    setFichaDevoto((atual) => (atual ? dizimistas.find((d) => d.id === atual.id) || atual : atual));
  }, [dizimistas]);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef(null);
  const { hasPermission } = useAuth();

  useEffect(() => {
    fetchDizimistas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros]);

  const fetchDizimistas = async () => {
    try {
      let url = `${API}/dizimistas?`;
      if (filtros.nota && filtros.nota !== "todos") url += `nota=${filtros.nota}&`;
      if (filtros.status && filtros.status !== "todos") url += `status=${filtros.status}&`;
      if (filtros.pendencia && filtros.pendencia !== "todos") url += `pendencia=${filtros.pendencia}&`;
      if (filtros.nome) url += `nome=${encodeURIComponent(filtros.nome)}&`;
      
      const response = await axios.get(url);
      setDizimistas(response.data);
    } catch (error) {
      toast.error("Erro ao buscar devotos");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingDizimista) {
        await axios.put(`${API}/dizimistas/${editingDizimista.id}`, formData);
        toast.success("Devoto atualizado!");
      } else {
        await axios.post(`${API}/dizimistas`, formData);
        toast.success("Devoto cadastrado!");
      }
      setDialogOpen(false);
      setEditingDizimista(null);
      setFormData({ 
        nome: "", telefone: "", email: "", 
        logradouro: "", numero: "", complemento: "", cep: "",
        carne_numero: "", valor_dizimo: 0,
        nota: "Novo", status: "Ativo"
      });
      fetchDizimistas();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao salvar");
    }
  };

  const handleEdit = (dizimista) => {
    setEditingDizimista(dizimista);
    setFormData({
      nome: dizimista.nome,
      telefone: dizimista.telefone || "",
      email: dizimista.email || "",
      logradouro: dizimista.logradouro || dizimista.endereco || "",
      numero: dizimista.numero || "",
      complemento: dizimista.complemento || "",
      cep: dizimista.cep || "",
      carne_numero: dizimista.carne_numero || "",
      valor_dizimo: dizimista.valor_dizimo || 0,
      nota: dizimista.nota || "Novo",
      status: dizimista.status || "Ativo"
    });
    setDialogOpen(true);
  };

  const handleDeleteFromEdit = async () => {
    if (!editingDizimista) return;
    try {
      await axios.delete(`${API}/dizimistas/${editingDizimista.id}`);
      toast.success("Devoto excluído!");
      setDialogOpen(false);
      setEditingDizimista(null);
      fetchDizimistas();
    } catch (error) {
      toast.error("Erro ao excluir");
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/dizimistas/${id}`);
      toast.success("Devoto excluído!");
      fetchDizimistas();
    } catch (error) {
      toast.error("Erro ao excluir");
    }
  };

  const downloadTemplate = async () => {
    try {
      const response = await axios.get(`${API}/dizimistas/template/excel`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'template_devotos.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("Template baixado!");
    } catch (error) {
      toast.error("Erro ao baixar template");
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setImporting(true);
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const response = await axios.post(`${API}/dizimistas/import/excel`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success(`${response.data.imported} dizimistas importados!`);
      if (response.data.errors?.length > 0) {
        toast.warning(`${response.data.errors.length} erros encontrados`);
      }
      setImportDialogOpen(false);
      fetchDizimistas();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao importar");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const exportList = async () => {
    try {
      let url = `${API}/dizimistas/export/excel?`;
      // Usa os mesmos filtros da listagem
      if (filtros.status && filtros.status !== "todos") url += `status=${filtros.status}&`;
      if (filtros.nota && filtros.nota !== "todos") url += `nota=${filtros.nota}&`;
      if (filtros.pendencia && filtros.pendencia !== "todos") url += `pendencia=${filtros.pendencia}&`;
      if (filtros.nome) url += `nome=${encodeURIComponent(filtros.nome)}&`;
      
      const response = await axios.get(url, { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', 'lista_devotos.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("Lista exportada!");
    } catch (error) {
      toast.error("Erro ao exportar");
    }
  };

  const canEdit = hasPermission("dizimistas", "edit");

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Devotos</h1>
            <p className="text-muted-foreground">Gerenciar membros devotos</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Import/Export Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" data-testid="btn-excel-menu">
                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                  Excel
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Importar</DropdownMenuLabel>
                <DropdownMenuItem onClick={downloadTemplate} data-testid="btn-download-template">
                  <Download className="w-4 h-4 mr-2" />
                  Baixar Template
                </DropdownMenuItem>
                {canEdit && (
                  <DropdownMenuItem onClick={() => setImportDialogOpen(true)} data-testid="btn-import-excel">
                    <Upload className="w-4 h-4 mr-2" />
                    Importar Arquivo
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Exportar</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => setExportDialogOpen(true)} data-testid="btn-export-excel">
                  <Printer className="w-4 h-4 mr-2" />
                  Imprimir Lista
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {canEdit && (
              <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) { setEditingDizimista(null); setFormData({ nome: "", telefone: "", email: "", logradouro: "", numero: "", complemento: "", cep: "", carne_numero: "", valor_dizimo: 0, nota: "Novo", status: "Ativo" }); } }}>
                <DialogTrigger asChild>
                  <Button className="bg-secondary text-secondary-foreground hover:bg-secondary/90" data-testid="btn-novo-dizimista">
                    <Plus className="w-4 h-4 mr-2" />
                    Novo Devoto
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>{editingDizimista ? "Editar Devoto" : "Novo Devoto"}</DialogTitle>
                    <DialogDescription>Preencha os dados do devoto</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="nome">Nome *</Label>
                      <Input
                        id="nome"
                        data-testid="input-nome"
                        value={formData.nome}
                        onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="telefone">Celular</Label>
                        <Input
                          id="telefone"
                          data-testid="input-telefone"
                          value={formData.telefone}
                          onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                          placeholder="(11) 99999-9999"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">E-mail</Label>
                        <Input
                          id="email"
                          data-testid="input-email"
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 gap-4">
                      <div className="col-span-6 space-y-2">
                        <Label htmlFor="logradouro">Logradouro</Label>
                        <Input
                          id="logradouro"
                          data-testid="input-logradouro"
                          value={formData.logradouro}
                          onChange={(e) => setFormData({ ...formData, logradouro: e.target.value })}
                          placeholder="Rua, Avenida..."
                        />
                      </div>
                      <div className="col-span-2 space-y-2">
                        <Label htmlFor="numero">Número</Label>
                        <Input
                          id="numero"
                          data-testid="input-numero"
                          value={formData.numero}
                          onChange={(e) => setFormData({ ...formData, numero: e.target.value })}
                        />
                      </div>
                      <div className="col-span-4 space-y-2">
                        <Label htmlFor="complemento">Complemento</Label>
                        <Input
                          id="complemento"
                          data-testid="input-complemento"
                          value={formData.complemento}
                          onChange={(e) => setFormData({ ...formData, complemento: e.target.value })}
                          placeholder="Apto, Bloco..."
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="cep">CEP</Label>
                        <Input
                          id="cep"
                          data-testid="input-cep"
                          value={formData.cep}
                          onChange={(e) => setFormData({ ...formData, cep: e.target.value })}
                          placeholder="00000-000"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="carne_numero">Nº Carnê</Label>
                        <Input
                          id="carne_numero"
                          data-testid="input-carne"
                          value={formData.carne_numero}
                          onChange={(e) => setFormData({ ...formData, carne_numero: e.target.value })}
                          placeholder="Ex: 0001"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="valor_dizimo">Valor R$</Label>
                        <Input
                          id="valor_dizimo"
                          data-testid="input-valor"
                          type="number"
                          step="0.01"
                          min="0"
                          value={formData.valor_dizimo}
                          onChange={(e) => setFormData({ ...formData, valor_dizimo: parseFloat(e.target.value) || 0 })}
                          placeholder="0,00"
                        />
                      </div>
                    </div>
                    <DialogFooter className="flex justify-between sm:justify-between">
                      {editingDizimista && (
                        <Button type="button" variant="destructive" onClick={handleDeleteFromEdit} data-testid="btn-deletar-dizimista">
                          <Trash2 className="w-4 h-4 mr-2" />
                          Excluir
                        </Button>
                      )}
                      <Button type="submit" data-testid="btn-salvar-dizimista">
                        {editingDizimista ? "Atualizar" : "Cadastrar"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Filtros - fora do card */}
        <div className="flex items-center gap-4 flex-wrap mb-4 p-4 bg-muted/30 rounded-lg">
          <div className="flex items-center gap-2">
            <Label className="text-sm text-muted-foreground whitespace-nowrap">Filtrar por:</Label>
          </div>
          <Input
            placeholder="Buscar por nome ou nº do carnê..."
            value={filtros.nome}
            onChange={(e) => setFiltros({...filtros, nome: e.target.value})}
            className="w-[260px] bg-background"
            data-testid="filtro-nome-diz"
          />
          <Select value={filtros.status} onValueChange={(v) => setFiltros({...filtros, status: v})}>
            <SelectTrigger className="w-[130px] bg-background" data-testid="filtro-status-diz">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos Status</SelectItem>
              <SelectItem value="Ativo">Ativo</SelectItem>
              <SelectItem value="Pendente">Pendente</SelectItem>
              <SelectItem value="Inativo">Inativo</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filtros.nota} onValueChange={(v) => setFiltros({...filtros, nota: v})}>
            <SelectTrigger className="w-[130px] bg-background" data-testid="filtro-nota-diz">
              <SelectValue placeholder="Nota" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas Notas</SelectItem>
              <SelectItem value="Novo">Novo</SelectItem>
              <SelectItem value="Atualizar">Atualizar</SelectItem>
              <SelectItem value="OK">OK</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filtros.pendencia} onValueChange={(v) => setFiltros({...filtros, pendencia: v})}>
            <SelectTrigger className="w-[170px] bg-background" data-testid="filtro-pendencia-diz">
              <SelectValue placeholder="Pagamento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="pendentes">Com pendência</SelectItem>
              <SelectItem value="quitados">Quitados</SelectItem>
            </SelectContent>
          </Select>
          {(filtros.status || filtros.nota || filtros.nome || filtros.pendencia) && 
           (filtros.status !== "todos" || filtros.nota !== "todos" || filtros.nome || filtros.pendencia !== "todos") && (
            <Button variant="ghost" size="sm" onClick={() => setFiltros({ nota: "", status: "", nome: "", pendencia: "" })} data-testid="btn-limpar-filtros-diz">
              Limpar
            </Button>
          )}
          <div className="ml-auto text-sm text-muted-foreground font-medium">
            {dizimistas.length} devoto(s) encontrado(s)
          </div>
        </div>

        {/* Import Dialog */}
        <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Importar Devotos</DialogTitle>
              <DialogDescription>Selecione um arquivo Excel (.xlsx) com os dados dos devotos</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground mb-4">Arraste o arquivo ou clique para selecionar</p>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                  ref={fileInputRef}
                  className="hidden"
                  id="file-upload"
                />
                <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={importing}>
                  {importing ? "Importando..." : "Selecionar Arquivo"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Não tem o template? <button onClick={downloadTemplate} className="text-primary underline">Baixe aqui</button>
              </p>
            </div>
          </DialogContent>
        </Dialog>

        {/* Export Dialog - Usa os mesmos filtros da listagem */}
        <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Exportar Lista de Devotos</DialogTitle>
              <DialogDescription>A exportação usará os mesmos filtros aplicados na listagem atual</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-muted p-4 rounded-lg">
                <p className="text-sm font-medium mb-2">Filtros ativos:</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>Status: {filtros.status && filtros.status !== "todos" ? filtros.status : "Todos"}</li>
                  <li>Nota: {filtros.nota && filtros.nota !== "todos" ? filtros.nota : "Todas"}</li>
                  {filtros.nome && <li>Busca: {filtros.nome}</li>}
                  <li>Pagamento: {filtros.pendencia === "pendentes" ? "Com pendência" : filtros.pendencia === "quitados" ? "Quitados" : "Todos"}</li>
                </ul>
              </div>
              <p className="text-sm text-muted-foreground">
                Total de {dizimistas.length} devoto(s) será(ão) exportado(s).
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setExportDialogOpen(false)}>Cancelar</Button>
              <Button onClick={() => { exportList(); setExportDialogOpen(false); }} data-testid="btn-confirmar-export">
                <Download className="w-4 h-4 mr-2" />
                Exportar Excel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Card>
          <CardContent className="p-0">
            <div className="max-h-[500px] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Nº Carnê</TableHead>
                    {canEdit && <TableHead className="text-center">Editar</TableHead>}
                    <TableHead>Celular</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-right">Pago</TableHead>
                    <TableHead className="text-right">Falta</TableHead>
                    <TableHead>Nota</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={canEdit ? 10 : 9} className="text-center py-8 text-muted-foreground">
                      Carregando...
                    </TableCell>
                  </TableRow>
                ) : dizimistas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canEdit ? 10 : 9} className="text-center py-8 text-muted-foreground">
                      Nenhum devoto cadastrado
                    </TableCell>
                  </TableRow>
                ) : (
                  dizimistas.map((dizimista) => (
                    <TableRow key={dizimista.id} data-testid={`row-dizimista-${dizimista.id}`}>
                      <TableCell className="font-medium">
                        <button type="button" onClick={() => setFichaDevoto(dizimista)} className="text-left hover:text-primary hover:underline underline-offset-2 transition-colors" data-testid={`btn-ficha-${dizimista.id}`}>
                          {dizimista.nome}
                        </button>
                      </TableCell>
                      <TableCell data-testid={`carne-dizimista-${dizimista.id}`}>{dizimista.carne_numero || "-"}</TableCell>
                      {canEdit && (
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button variant="ghost" size="sm" onClick={() => handleEdit(dizimista)} data-testid={`btn-edit-${dizimista.id}`}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(dizimista.id)} data-testid={`btn-delete-${dizimista.id}`}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                      <TableCell>{dizimista.telefone || "-"}</TableCell>
                      <TableCell>{dizimista.email || "-"}</TableCell>
                      <TableCell className="text-right font-medium" data-testid={`valor-dizimista-${dizimista.id}`}>
                        {(dizimista.valor_dizimo || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </TableCell>
                      <TableCell className="text-right text-green-600" data-testid={`pago-dizimista-${dizimista.id}`}>
                        {(dizimista.total_pago || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </TableCell>
                      <TableCell className={`text-right ${dizimista.total_falta > 0 ? "text-red-600 font-medium" : "text-muted-foreground"}`} data-testid={`falta-dizimista-${dizimista.id}`}>
                        {(dizimista.valor_dizimo || 0) > 0 && !dizimista.total_falta ? (
                          <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300" data-testid={`quitado-dizimista-${dizimista.id}`}>Quitado</Badge>
                        ) : (dizimista.total_falta || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={
                            dizimista.nota === "OK" ? "bg-green-100 text-green-700 border-green-300" :
                            dizimista.nota === "Atualizar" ? "bg-amber-100 text-amber-700 border-amber-300" :
                            "bg-blue-100 text-blue-700 border-blue-300"
                          }
                        >
                          {dizimista.nota || "Novo"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={
                            dizimista.status === "Ativo" ? "bg-green-100 text-green-700 border-green-300" :
                            dizimista.status === "Pendente" ? "bg-amber-100 text-amber-700 border-amber-300" :
                            "bg-red-100 text-red-700 border-red-300"
                          }
                        >
                          {dizimista.status || "Ativo"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
              {!loading && dizimistas.length > 0 && (
                <TableFooter className="sticky bottom-0 z-10" data-testid="devotos-table-footer">
                  <TableRow>
                    <TableCell colSpan={canEdit ? 5 : 4} className="font-bold">TOTAL ({dizimistas.length} devoto(s))</TableCell>
                    <TableCell className="text-right font-bold" data-testid="devotos-total-valor">
                      {dizimistas.reduce((s, d) => s + (d.valor_dizimo || 0), 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </TableCell>
                    <TableCell className="text-right font-bold text-green-600" data-testid="devotos-total-pago">
                      {dizimistas.reduce((s, d) => s + (d.total_pago || 0), 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </TableCell>
                    <TableCell className="text-right font-bold text-red-600" data-testid="devotos-total-falta">
                      {dizimistas.reduce((s, d) => s + (d.total_falta || 0), 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </TableCell>
                    <TableCell colSpan={2} />
                  </TableRow>
                </TableFooter>
              )}
            </Table>
            </div>
          </CardContent>
        </Card>
        <DevotoFicha dizimista={fichaDevoto} onClose={() => setFichaDevoto(null)} onChanged={fetchDizimistas} canEdit={canEdit} />

      </div>
    </Layout>
  );
};

// Contribuicoes Page
const ContribuicoesPage = () => {
  const [contribuicoes, setContribuicoes] = useState([]);
  const [dizimistas, setDizimistas] = useState([]);
  const [valoresMensais, setValoresMensais] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingContribuicao, setEditingContribuicao] = useState(null);
  const [showDetailedList, setShowDetailedList] = useState(false);
  const [buscaLista, setBuscaLista] = useState("");

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [contribuicaoToDelete, setContribuicaoToDelete] = useState(null);
  const [dizimistaSearch, setDizimistaSearch] = useState("");
  const [dizimistaDropdownOpen, setDizimistaDropdownOpen] = useState(false);
  
  // Função para obter valores padrão (data atual)
  const getDefaultFormData = () => {
    const hoje = new Date();
    const dataAtual = hoje.toISOString().split('T')[0]; // formato YYYY-MM-DD
    return {
      dizimista_id: "", 
      valor: "", 
      data: dataAtual, 
      meio: "",
      carne_numero: "",
      parcela: ""
    };
  };
  
  const [formData, setFormData] = useState(getDefaultFormData());
  const [filtros, setFiltros] = useState({ dizimista_id: "", ano: "" });
  const { hasPermission, user } = useAuth();
  const isAdmin = user?.role === "admin";

  // Filtrar dizimistas pela busca
  const filteredDizimistas = useMemo(() => {
    if (!dizimistaSearch) return dizimistas;
    const termo = dizimistaSearch.toLowerCase().trim();
    return dizimistas.filter(d => 
      d.nome.toLowerCase().includes(termo) || (d.carne_numero || "").toLowerCase().includes(termo)
    );
  }, [dizimistas, dizimistaSearch]);

  // Obter nome do dizimista selecionado
  const selectedDizimistaName = useMemo(() => {
    if (!formData.dizimista_id) return "";
    const found = dizimistas.find(d => d.id === formData.dizimista_id);
    return found ? found.nome : "";
  }, [formData.dizimista_id, dizimistas]);

  const meses = [
    { value: "1", label: "Janeiro" },
    { value: "2", label: "Fevereiro" },
    { value: "3", label: "Março" },
    { value: "4", label: "Abril" },
    { value: "5", label: "Maio" },
    { value: "6", label: "Junho" },
    { value: "7", label: "Julho" },
    { value: "8", label: "Agosto" },
    { value: "9", label: "Setembro" },
    { value: "10", label: "Outubro" },
    { value: "11", label: "Novembro" },
    { value: "12", label: "Dezembro" }
  ];

  // Gerar lista de anos (últimos 3 anos)
  const anoAtual = new Date().getFullYear();
  const anos = [anoAtual, anoAtual - 1, anoAtual - 2];

  // Gerar últimos 12 meses
  const getUltimos12Meses = () => {
    const resultado = [];
    const hoje = new Date();
    for (let i = 0; i < 12; i++) {
      const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      resultado.push({
        mes: data.getMonth() + 1,
        ano: data.getFullYear(),
        label: `${meses[data.getMonth()].label}/${data.getFullYear()}`
      });
    }
    return resultado;
  };

  const ultimos12Meses = getUltimos12Meses();

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros]);

  const fetchData = async () => {
    try {
      // Fetch dizimistas for dropdown
      const dizRes = await axios.get(`${API}/dizimistas`);
      setDizimistas(dizRes.data);

      // Fetch valores mensais do relatório
      const valoresRes = await axios.get(`${API}/valores-mensais`);
      setValoresMensais(valoresRes.data);

      // Fetch contribuicoes with filters
      let url = `${API}/contribuicoes?`;
      if (filtros.dizimista_id) url += `dizimista_id=${filtros.dizimista_id}&`;
      
      const contribRes = await axios.get(url);
      setContribuicoes(contribRes.data);
    } catch (error) {
      toast.error("Erro ao buscar dados");
    } finally {
      setLoading(false);
    }
  };

  // Sincronizar contribuições com valores mensais
  const handleSincronizar = async () => {
    setSyncing(true);
    try {
      const response = await axios.post(`${API}/contribuicoes/sincronizar-valores-mensais`);
      toast.success(response.data.message);
      fetchData(); // Recarregar dados
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao sincronizar");
    } finally {
      setSyncing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validação
    if (!formData.dizimista_id) {
      toast.error("Selecione um devoto");
      return;
    }
    if (!formData.valor || parseFloat(formData.valor) <= 0) {
      toast.error("Informe um valor válido");
      return;
    }
    
    try {
      const payload = {
        ...formData,
        valor: parseFloat(formData.valor) || 0,
        parcela: parseInt(formData.parcela) || 0
      };

      if (editingContribuicao) {
        await axios.put(`${API}/contribuicoes/${editingContribuicao.id}`, payload);
        toast.success("Contribuição atualizada!");
      } else {
        await axios.post(`${API}/contribuicoes`, payload);
        toast.success("Contribuição registrada!");
      }
      setDialogOpen(false);
      setEditingContribuicao(null);
      setFormData(getDefaultFormData());
      setDizimistaSearch("");
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao salvar");
    }
  };

  const handleEdit = (contrib) => {
    setEditingContribuicao(contrib);
    setFormData({
      dizimista_id: contrib.dizimista_id,
      valor: contrib.valor.toString(),
      data: contrib.data?.split("T")[0] || "",
      meio: contrib.meio || "",
      carne_numero: contrib.carne_numero || "",
      parcela: contrib.parcela ? String(contrib.parcela) : ""
    });
    setDialogOpen(true);
  };

  // Abrir modal de confirmação para deletar
  const openDeleteDialog = (contrib) => {
    setContribuicaoToDelete(contrib);
    setDeleteDialogOpen(true);
  };

  // Confirmar exclusão
  const confirmDelete = async () => {
    if (!contribuicaoToDelete) return;
    try {
      await axios.delete(`${API}/contribuicoes/${contribuicaoToDelete.id}`);
      toast.success("Contribuição excluída!");
      fetchData();
    } catch (error) {
      toast.error("Erro ao excluir");
    } finally {
      setDeleteDialogOpen(false);
      setContribuicaoToDelete(null);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('pt-BR');
    } catch {
      return dateStr;
    }
  };

  const canEdit = hasPermission("dizimistas", "edit");

  const totalContribuicoes = contribuicoes.reduce((sum, c) => sum + (c.valor || 0), 0);
  const dizimistasMap = Object.fromEntries(dizimistas.map((d) => [d.id, d]));
  const termoLista = buscaLista.toLowerCase().trim();
  const contribuicoesLista = !termoLista ? contribuicoes : contribuicoes.filter((c) =>
    (c.dizimista_nome || "").toLowerCase().includes(termoLista) ||
    (c.carne_numero || dizimistasMap[c.dizimista_id]?.carne_numero || "").toLowerCase().includes(termoLista)
  );

  // Agrupar contribuições por mês de referência
  const contribuicoesPorMes = contribuicoes.reduce((acc, contrib) => {
    const mesKey = contrib.mes_referencia || "sem_mes";
    if (!acc[mesKey]) {
      acc[mesKey] = { total: 0, quantidade: 0 };
    }
    acc[mesKey].total += contrib.valor || 0;
    acc[mesKey].quantidade += 1;
    return acc;
  }, {});

  // Criar mapa de valores mensais do relatório por mês/ano
  const valoresMensaisMap = valoresMensais.reduce((acc, v) => {
    const key = `${v.mes}-${v.ano}`;
    acc[key] = { valor: v.valor, mes: v.mes, ano: v.ano };
    return acc;
  }, {});

  // Calcular total dos últimos 12 meses
  const totalUltimos12Meses = ultimos12Meses.reduce((sum, item) => {
    const key = `${item.mes}-${item.ano}`;
    return sum + (valoresMensaisMap[key]?.valor || 0);
  }, 0);

  // Contar contribuições dos últimos 12 meses
  const totalContribUltimos12 = contribuicoes.filter(c => {
    if (!c.mes_referencia || !c.data) return false;
    const ano = parseInt(c.data.substring(0, 4));
    const mes = parseInt(c.mes_referencia);
    return ultimos12Meses.some(u => u.mes === mes && u.ano === ano);
  }).length;

  return (
    <Layout>
      <div className="page-container">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Contribuições</h1>
            <p className="text-muted-foreground">Gerenciar contribuições dos devotos</p>
          </div>
          <div className="flex gap-2">
            {isAdmin && (
              <Button 
                variant="outline"
                onClick={handleSincronizar}
                disabled={syncing}
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                {syncing ? "Sincronizando..." : "Atualizar Relatório"}
              </Button>
            )}
            {isAdmin && (
              <Button 
                variant={showDetailedList ? "default" : "outline"}
                onClick={() => setShowDetailedList(!showDetailedList)}
              >
                <FileText className="w-4 h-4 mr-2" />
                {showDetailedList ? "Ocultar Lista" : "Ver Lista Detalhada"}
              </Button>
            )}
            {canEdit && (
              <Dialog open={dialogOpen} onOpenChange={(open) => { 
                setDialogOpen(open); 
                if (!open) { 
                  setEditingContribuicao(null); 
                  setFormData(getDefaultFormData());
                  setDizimistaSearch("");
                  setDizimistaDropdownOpen(false);
                } 
              }}>
                <DialogTrigger asChild>
                  <Button className="bg-secondary text-secondary-foreground hover:bg-secondary/90">
                    <Plus className="w-4 h-4 mr-2" />
                    Nova Contribuição
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{editingContribuicao ? "Editar Contribuição" : "Nova Contribuição"}</DialogTitle>
                    <DialogDescription>Registre uma contribuição de dízimo</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="dizimista_id">Devoto *</Label>
                      <div className="relative">
                        <Input
                          placeholder="Buscar por nome ou nº do carnê..."
                          data-testid="contrib-busca-devoto"
                          value={editingContribuicao ? selectedDizimistaName : dizimistaSearch || selectedDizimistaName}
                          onChange={(e) => {
                            setDizimistaSearch(e.target.value);
                            setDizimistaDropdownOpen(true);
                            if (!e.target.value) {
                              setFormData({ ...formData, dizimista_id: "" });
                            }
                          }}
                          onFocus={() => setDizimistaDropdownOpen(true)}
                          disabled={!!editingContribuicao}
                          className="w-full"
                        />
                        {dizimistaDropdownOpen && !editingContribuicao && filteredDizimistas.length > 0 && (
                          <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-60 overflow-auto">
                            {filteredDizimistas.slice(0, 50).map(d => (
                              <div
                                key={d.id}
                                className="px-3 py-2 cursor-pointer hover:bg-muted transition-colors flex items-center justify-between gap-2"
                                data-testid={`contrib-opcao-devoto-${d.id}`}
                                onClick={() => {
                                  setFormData({ ...formData, dizimista_id: d.id, carne_numero: d.carne_numero || formData.carne_numero });
                                  setDizimistaSearch(d.nome);
                                  setDizimistaDropdownOpen(false);
                                }}
                              >
                                <span>{d.nome}</span>
                                {d.carne_numero && <span className="text-xs text-muted-foreground whitespace-nowrap">Carnê {d.carne_numero}</span>}
                              </div>
                            ))}
                          </div>
                        )}
                        {dizimistaDropdownOpen && !editingContribuicao && dizimistaSearch && filteredDizimistas.length === 0 && (
                          <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg p-3 text-muted-foreground">
                            Nenhum devoto encontrado
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="valor">Valor (R$) *</Label>
                        <Input
                          id="valor"
                          type="number"
                          step="0.01"
                          value={formData.valor}
                          onChange={(e) => setFormData({ ...formData, valor: e.target.value })}
                          placeholder="0,00"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="data">Data</Label>
                        <Input
                          id="data"
                          type="date"
                          value={formData.data}
                          onChange={(e) => setFormData({ ...formData, data: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="meio">Meio</Label>
                      <Select 
                        value={formData.meio || "nenhum"} 
                        onValueChange={(v) => setFormData({ ...formData, meio: v === "nenhum" ? "" : v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="nenhum">Selecione</SelectItem>
                          <SelectItem value="Envelope">Envelope</SelectItem>
                          <SelectItem value="Pix/Depósito">Pix/Depósito</SelectItem>
                          <SelectItem value="Presencial">Presencial</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="carne_numero">Nº Carnê</Label>
                        <Input
                          id="carne_numero"
                          data-testid="input-contrib-carne"
                          value={formData.carne_numero}
                          onChange={(e) => setFormData({ ...formData, carne_numero: e.target.value })}
                          placeholder="Ex: 0001"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="parcela">Nº Parcela</Label>
                        <Select
                          value={formData.parcela ? String(formData.parcela) : "nenhum"}
                          onValueChange={(v) => setFormData({ ...formData, parcela: v === "nenhum" ? "" : v })}
                        >
                          <SelectTrigger data-testid="select-parcela">
                            <SelectValue placeholder="Selecione" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nenhum">Selecione</SelectItem>
                            {[1,2,3,4,5,6,7,8,9,10].map(n => (
                              <SelectItem key={n} value={String(n)}>{parcelaLabel(n)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit">
                        {editingContribuicao ? "Atualizar" : "Registrar"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total de Registros</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{contribuicoes.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Valor Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(totalContribuicoes)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Devotos Cadastrados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{dizimistas.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="pt-4">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <Label className="text-sm text-muted-foreground whitespace-nowrap">Filtrar por:</Label>
              </div>
              <Select value={filtros.ano} onValueChange={(v) => setFiltros({...filtros, ano: v})}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue placeholder="Ano" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  {anos.map(ano => (
                    <SelectItem key={ano} value={String(ano)}>{ano}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(filtros.ano && filtros.ano !== "todos") && (
                <Button variant="ghost" size="sm" onClick={() => setFiltros({ dizimista_id: "", ano: "" })}>
                  Limpar
                </Button>
              )}
              <div className="ml-auto text-sm text-muted-foreground">
                {contribuicoes.length} contribuição(ões) encontrada(s)
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Lista Detalhada - Apenas Admin */}
        {isAdmin && showDetailedList && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Lista Detalhada de Contribuições
              </CardTitle>
              <CardDescription>Visualização completa com filtros (apenas administradores)</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex items-center gap-4 mb-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <Label className="text-sm text-muted-foreground whitespace-nowrap">Filtrar por:</Label>
                </div>
                <Input
                  placeholder="Buscar por nome ou nº do carnê..."
                  value={buscaLista}
                  onChange={(e) => setBuscaLista(e.target.value)}
                  className="w-[260px]"
                  data-testid="lista-detalhada-busca"
                />
                <Select 
                  value={filtros.dizimista_id || "todos"} 
                  onValueChange={(v) => setFiltros({...filtros, dizimista_id: v === "todos" ? "" : v})}
                >
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Devoto" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os Devotos</SelectItem>
                    {dizimistas.map(d => (
                      <SelectItem key={d.id} value={d.id}>{d.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {filtros.dizimista_id && (
                  <Button variant="ghost" size="sm" onClick={() => setFiltros({ ...filtros, dizimista_id: "" })}>
                    Limpar Filtros
                  </Button>
                )}
              </div>
            </CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Devoto</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Nº Carnê</TableHead>
                  <TableHead className="text-right">Valor Total</TableHead>
                  <TableHead className="text-right">Valor Parcela</TableHead>
                  <TableHead className="text-right">Total Pago</TableHead>
                  <TableHead>Meio</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contribuicoesLista.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Nenhuma contribuição encontrada
                    </TableCell>
                  </TableRow>
                ) : (
                  contribuicoesLista.map((contrib) => {
                    const devoto = dizimistasMap[contrib.dizimista_id];
                    return (
                    <TableRow key={contrib.id}>
                      <TableCell className="font-medium">{contrib.dizimista_nome || "—"}</TableCell>
                      <TableCell>{formatDate(contrib.data)}</TableCell>
                      <TableCell data-testid={`contrib-carne-${contrib.id}`}>{contrib.carne_numero || devoto?.carne_numero || "—"}</TableCell>
                      <TableCell className="text-right" data-testid={`contrib-valor-total-${contrib.id}`}>{formatCurrency(devoto?.valor_dizimo || 0)}</TableCell>
                      <TableCell className="text-right" data-testid={`contrib-valor-parcela-${contrib.id}`}>
                        {formatCurrency(contrib.valor)}
                        {contrib.parcela > 0 && <span className="block text-xs text-muted-foreground">Parcela {parcelaLabel(contrib.parcela)}</span>}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-green-600" data-testid={`contrib-valor-pago-${contrib.id}`}>{formatCurrency(devoto?.total_pago || 0)}</TableCell>
                      <TableCell>{contrib.meio || "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(contrib)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(contrib)}>
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* Modal de Confirmação de Exclusão */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="w-5 h-5" />
                Confirmar Exclusão
              </DialogTitle>
              <DialogDescription className="pt-2">
                Tem certeza que deseja excluir esta contribuição?
                {contribuicaoToDelete && (
                  <div className="mt-3 p-3 bg-muted rounded-lg">
                    <p><strong>Devoto:</strong> {contribuicaoToDelete.dizimista_nome}</p>
                    <p><strong>Valor:</strong> {formatCurrency(contribuicaoToDelete.valor)}</p>
                    <p><strong>Data:</strong> {formatDate(contribuicaoToDelete.data)}</p>
                  </div>
                )}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Cancelar
              </Button>
              <Button variant="destructive" onClick={confirmDelete}>
                <Trash2 className="w-4 h-4 mr-2" />
                Excluir
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

// Relatorios Page
const RelatoriosPage = () => {
  const [resumo, setResumo] = useState(null);
  const [contribuicoes, setContribuicoes] = useState([]);
  const [valoresMensais, setValoresMensais] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ mes: "", ano: "", valor: "", observacao: "" });
  const [filtros, setFiltros] = useState({
    mesInicio: "",
    anoInicio: "",
    mesFim: "",
    anoFim: "",
    status: "",
    nota: ""
  });
  const { hasPermission } = useAuth();

  const meses = [
    { value: "1", label: "Janeiro" },
    { value: "2", label: "Fevereiro" },
    { value: "3", label: "Março" },
    { value: "4", label: "Abril" },
    { value: "5", label: "Maio" },
    { value: "6", label: "Junho" },
    { value: "7", label: "Julho" },
    { value: "8", label: "Agosto" },
    { value: "9", label: "Setembro" },
    { value: "10", label: "Outubro" },
    { value: "11", label: "Novembro" },
    { value: "12", label: "Dezembro" }
  ];

  const currentYear = new Date().getFullYear();
  const anos = Array.from({ length: 10 }, (_, i) => currentYear - i);

  // Calcular total do ano atual
  const totalAnoAtual = valoresMensais
    .filter(v => v.ano === currentYear)
    .reduce((sum, v) => sum + (v.valor || 0), 0);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchResumoEContribuicoes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros]);

  const fetchData = async () => {
    try {
      const valoresRes = await axios.get(`${API}/valores-mensais`);
      setValoresMensais(valoresRes.data);
      await fetchResumoEContribuicoes();
    } catch (error) {
      toast.error("Erro ao buscar relatórios");
    } finally {
      setLoading(false);
    }
  };

  const fetchResumoEContribuicoes = async () => {
    try {
      let baseParams = "";
      if (filtros.mesInicio) baseParams += `mes_inicio=${filtros.mesInicio}&`;
      if (filtros.anoInicio) baseParams += `ano_inicio=${filtros.anoInicio}&`;
      if (filtros.mesFim) baseParams += `mes_fim=${filtros.mesFim}&`;
      if (filtros.anoFim) baseParams += `ano_fim=${filtros.anoFim}&`;
      if (filtros.status && filtros.status !== "todos") baseParams += `status=${filtros.status}&`;
      if (filtros.nota && filtros.nota !== "todos") baseParams += `nota=${filtros.nota}&`;
      
      const [resumoRes, contribRes] = await Promise.all([
        axios.get(`${API}/relatorios/resumo?${baseParams}`),
        axios.get(`${API}/relatorios/contribuicoes?${baseParams}`)
      ]);
      
      setResumo(resumoRes.data);
      setContribuicoes(contribRes.data);
    } catch (error) {
      // Error handled silently
      toast.error("Erro ao buscar dados filtrados");
    }
  };

  const limparFiltros = () => {
    setFiltros({
      mesInicio: "",
      anoInicio: "",
      mesFim: "",
      anoFim: "",
      status: "",
      nota: ""
    });
  };

  const temFiltrosAtivos = filtros.mesInicio || filtros.anoInicio || filtros.mesFim || filtros.anoFim || 
    (filtros.status && filtros.status !== "todos") || (filtros.nota && filtros.nota !== "todos");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/valores-mensais`, {
        mes: parseInt(formData.mes),
        ano: parseInt(formData.ano),
        valor: parseFloat(formData.valor),
        observacao: formData.observacao
      });
      toast.success("Valor mensal registrado!");
      setDialogOpen(false);
      setFormData({ mes: "", ano: "", valor: "", observacao: "" });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao salvar");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Deseja excluir este valor mensal?")) return;
    try {
      await axios.delete(`${API}/valores-mensais/${id}`);
      toast.success("Valor excluído!");
      fetchData();
    } catch (error) {
      toast.error("Erro ao excluir");
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString('pt-BR');
  };

  const getMesNome = (mes) => {
    return meses.find(m => m.value === String(mes))?.label || mes;
  };

  // Prepare chart data - last 15 months with average line
  const prepareChartData = () => {
    if (!resumo?.por_mes) return [];
    
    const data = [];
    const today = new Date();
    let total = 0;
    let count = 0;
    
    for (let i = 14; i >= 0; i--) {
      const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const mesNome = meses[date.getMonth()].label.substring(0, 3);
      const valor = resumo.por_mes[key] || 0;
      
      if (valor > 0) {
        total += valor;
        count++;
      }
      
      data.push({
        mes: `${mesNome}/${date.getFullYear().toString().slice(-2)}`,
        valor: valor,
        mesCompleto: `${meses[date.getMonth()].label} ${date.getFullYear()}`
      });
    }
    
    // Add average to each data point
    const media = count > 0 ? total / count : 0;
    data.forEach(d => {
      d.media = media;
    });
    
    return { data, media };
  };

  const { data: chartData, media: mediaArrecadacao } = prepareChartData() || { data: [], media: 0 };
  const canEdit = hasPermission("relatorios", "edit");

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card border rounded-lg shadow-lg p-3">
          <p className="font-medium">{payload[0].payload.mesCompleto}</p>
          <p className="text-primary font-bold">{formatCurrency(payload[0].value)}</p>
          {payload[1] && (
            <p className="text-muted-foreground text-sm">Média: {formatCurrency(payload[1].value)}</p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Relatórios</h1>
            <p className="text-muted-foreground">Visualize os relatórios de contribuições</p>
          </div>
        </div>

        <div className="bento-grid">
          <Card data-testid="card-total-dizimistas">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Devotos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{loading ? "-" : resumo?.total_dizimistas || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {resumo?.dizimistas_ativos || 0} ativos
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-total-arrecadado">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Arrecadado ({currentYear})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{loading ? "-" : formatCurrency(totalAnoAtual)}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Soma das contribuições do ano
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Histórico de Contribuições</CardTitle>
                  <CardDescription>Filtre por período, status ou nota dos devotos</CardDescription>
                </div>
                {temFiltrosAtivos && (
                  <Button variant="ghost" size="sm" onClick={limparFiltros}>
                    Limpar Filtros
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Mês Início</Label>
                  <Select value={filtros.mesInicio} onValueChange={(v) => setFiltros({...filtros, mesInicio: v})}>
                    <SelectTrigger className="h-9" data-testid="filtro-mes-inicio">
                      <SelectValue placeholder="Mês" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {meses.map(m => (
                        <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Ano Início</Label>
                  <Select value={filtros.anoInicio} onValueChange={(v) => setFiltros({...filtros, anoInicio: v})}>
                    <SelectTrigger className="h-9" data-testid="filtro-ano-inicio">
                      <SelectValue placeholder="Ano" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {anos.map(a => (
                        <SelectItem key={a} value={String(a)}>{a}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Mês Fim</Label>
                  <Select value={filtros.mesFim} onValueChange={(v) => setFiltros({...filtros, mesFim: v})}>
                    <SelectTrigger className="h-9" data-testid="filtro-mes-fim">
                      <SelectValue placeholder="Mês" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {meses.map(m => (
                        <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Ano Fim</Label>
                  <Select value={filtros.anoFim} onValueChange={(v) => setFiltros({...filtros, anoFim: v})}>
                    <SelectTrigger className="h-9" data-testid="filtro-ano-fim">
                      <SelectValue placeholder="Ano" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {anos.map(a => (
                        <SelectItem key={a} value={String(a)}>{a}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Status</Label>
                  <Select value={filtros.status} onValueChange={(v) => setFiltros({...filtros, status: v})}>
                    <SelectTrigger className="h-9" data-testid="filtro-status">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      <SelectItem value="Ativo">Ativo</SelectItem>
                      <SelectItem value="Pendente">Pendente</SelectItem>
                      <SelectItem value="Inativo">Inativo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Nota</Label>
                  <Select value={filtros.nota} onValueChange={(v) => setFiltros({...filtros, nota: v})}>
                    <SelectTrigger className="h-9" data-testid="filtro-nota">
                      <SelectValue placeholder="Nota" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todas</SelectItem>
                      <SelectItem value="Novo">Novo</SelectItem>
                      <SelectItem value="Atualizar">Atualizar</SelectItem>
                      <SelectItem value="OK">OK</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Devoto</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Nota</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Observação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Carregando...
                    </TableCell>
                  </TableRow>
                ) : contribuicoes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Nenhuma contribuição {temFiltrosAtivos ? "encontrada para os filtros selecionados" : "registrada"}
                    </TableCell>
                  </TableRow>
                ) : (
                  contribuicoes.map((contrib) => (
                    <TableRow key={contrib.id}>
                      <TableCell className="font-medium">{contrib.dizimista_nome}</TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={
                            contrib.dizimista_status === "Ativo" ? "bg-green-100 text-green-700 border-green-300" :
                            contrib.dizimista_status === "Pendente" ? "bg-amber-100 text-amber-700 border-amber-300" :
                            "bg-red-100 text-red-700 border-red-300"
                          }
                        >
                          {contrib.dizimista_status || "-"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={
                            contrib.dizimista_nota === "OK" ? "bg-green-100 text-green-700 border-green-300" :
                            contrib.dizimista_nota === "Atualizar" ? "bg-amber-100 text-amber-700 border-amber-300" :
                            "bg-blue-100 text-blue-700 border-blue-300"
                          }
                        >
                          {contrib.dizimista_nota || "-"}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatCurrency(contrib.valor)}</TableCell>
                      <TableCell>{formatDate(contrib.data)}</TableCell>
                      <TableCell>{contrib.observacao || "-"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

// Configuracoes Page
const AlterarSenhaCard = () => {
  const [form, setForm] = useState({ atual: "", nova: "", confirmar: "" });
  const [saving, setSaving] = useState(false);

  const salvar = async (e) => {
    e.preventDefault();
    if (form.nova.length < 8) { toast.error("A nova senha deve ter pelo menos 8 caracteres"); return; }
    if (form.nova !== form.confirmar) { toast.error("A confirmação não confere com a nova senha"); return; }
    setSaving(true);
    try {
      await axios.post(`${API}/auth/change-password`, { current_password: form.atual, new_password: form.nova });
      toast.success("Senha alterada com sucesso");
      setForm({ atual: "", nova: "", confirmar: "" });
    } catch (err) {
      const d = err.response?.data?.detail;
      toast.error(typeof d === "string" ? d : "Erro ao alterar senha");
    } finally { setSaving(false); }
  };

  return (
    <Card className="max-w-md" data-testid="alterar-senha-card">
      <CardHeader>
        <CardTitle>Alterar minha senha</CardTitle>
        <CardDescription>A nova senha deve ter pelo menos 8 caracteres</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={salvar} className="space-y-4">
          <div className="space-y-1">
            <Label>Senha atual</Label>
            <Input type="password" value={form.atual} onChange={(e) => setForm({ ...form, atual: e.target.value })} required data-testid="senha-atual-input" />
          </div>
          <div className="space-y-1">
            <Label>Nova senha</Label>
            <Input type="password" value={form.nova} onChange={(e) => setForm({ ...form, nova: e.target.value })} required data-testid="senha-nova-input" />
          </div>
          <div className="space-y-1">
            <Label>Confirmar nova senha</Label>
            <Input type="password" value={form.confirmar} onChange={(e) => setForm({ ...form, confirmar: e.target.value })} required data-testid="senha-confirmar-input" />
          </div>
          <Button type="submit" disabled={saving} className="w-full" data-testid="senha-salvar-btn">{saving ? "Salvando..." : "Alterar senha"}</Button>
        </form>
      </CardContent>
    </Card>
  );
};

const ConfiguracoesPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [permissionsDialogOpen, setPermissionsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [formData, setFormData] = useState({ username: "", password: "", name: "", role: "user" });
  const [permissions, setPermissions] = useState({
    dashboard_view: true,
    dizimistas_view: false,
    dizimistas_edit: false,
    contribuicoes_view: false,
    contribuicoes_edit: false,
    relatorios_view: false,
    relatorios_edit: false
  });
  const { user: currentUser } = useAuth();

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API}/users`);
      setUsers(response.data);
    } catch (error) {
      toast.error("Erro ao buscar usuários");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingUser) {
        const updateData = { name: formData.name, role: formData.role };
        await axios.put(`${API}/users/${editingUser.id}`, updateData);
        toast.success("Usuário atualizado!");
      } else {
        await axios.post(`${API}/users`, formData);
        toast.success("Usuário criado!");
      }
      setDialogOpen(false);
      setEditingUser(null);
      setFormData({ username: "", password: "", name: "", role: "user" });
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao salvar");
    }
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      password: "",
      name: user.name,
      role: user.role
    });
    setDialogOpen(true);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/users/${id}`);
      toast.success("Usuário excluído!");
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao excluir");
    }
  };

  const openPermissionsDialog = (user) => {
    setSelectedUser(user);
    setPermissions(user.permissions || {
      dashboard_view: true,
      dizimistas_view: false,
      dizimistas_edit: false,
      contribuicoes_view: false,
      contribuicoes_edit: false,
      relatorios_view: false,
      relatorios_edit: false
    });
    setPermissionsDialogOpen(true);
  };

  const handleSavePermissions = async () => {
    try {
      await axios.put(`${API}/users/${selectedUser.id}/permissions`, permissions);
      toast.success("Permissões atualizadas!");
      setPermissionsDialogOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (error) {
      toast.error("Erro ao salvar permissões");
    }
  };

  const getPermissionLevel = (perms) => {
    if (!perms) return "Nenhum";
    const hasView = perms.dashboard_view || perms.dizimistas_view || perms.contribuicoes_view || perms.relatorios_view;
    const hasEdit = perms.dizimistas_edit || perms.contribuicoes_edit || perms.relatorios_edit;
    if (hasEdit) return "Editar";
    if (hasView) return "Visualizar";
    return "Nenhum";
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Configurações</h1>
          <p className="text-muted-foreground">Gerenciar usuários e permissões do sistema</p>
        </div>

        <Tabs defaultValue="usuarios" className="space-y-6">
          <TabsList>
            <TabsTrigger value="usuarios" data-testid="tab-usuarios">Usuários</TabsTrigger>
            <TabsTrigger value="permissoes" data-testid="tab-permissoes">Permissões</TabsTrigger>
            <TabsTrigger value="senha" data-testid="tab-minha-senha">Minha Senha</TabsTrigger>
          </TabsList>

          <TabsContent value="senha">
            <AlterarSenhaCard />
          </TabsContent>

          <TabsContent value="usuarios" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) { setEditingUser(null); setFormData({ username: "", password: "", name: "", role: "user" }); } }}>
                <DialogTrigger asChild>
                  <Button className="bg-secondary text-secondary-foreground hover:bg-secondary/90" data-testid="btn-novo-usuario">
                    <Plus className="w-4 h-4 mr-2" />
                    Novo Usuário
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingUser ? "Editar Usuário" : "Novo Usuário"}</DialogTitle>
                    <DialogDescription>
                      {editingUser ? "Atualize os dados do usuário" : "Preencha os dados do novo usuário"}
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="username">Usuário *</Label>
                      <Input
                        id="username"
                        data-testid="input-username"
                        value={formData.username}
                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        disabled={!!editingUser}
                        required={!editingUser}
                      />
                    </div>
                    {!editingUser && (
                      <div className="space-y-2">
                        <Label htmlFor="password">Senha *</Label>
                        <Input
                          id="password"
                          data-testid="input-password"
                          type="password"
                          value={formData.password}
                          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                          required
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="name">Nome Completo *</Label>
                      <Input
                        id="name"
                        data-testid="input-name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role">Tipo de Usuário</Label>
                      <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value })}>
                        <SelectTrigger data-testid="select-role">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">Usuário</SelectItem>
                          <SelectItem value="admin">Administrador</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button type="submit" data-testid="btn-salvar-usuario">
                        {editingUser ? "Atualizar" : "Criar Usuário"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          Carregando...
                        </TableCell>
                      </TableRow>
                    ) : users.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          Nenhum usuário cadastrado
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((user) => (
                        <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                          <TableCell className="font-medium">{user.name}</TableCell>
                          <TableCell>{user.username}</TableCell>
                          <TableCell>
                            <Badge className={user.role === "admin" ? "badge-admin" : "badge-user"}>
                              {user.role === "admin" ? "Administrador" : "Usuário"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={user.active ? "default" : "secondary"}>
                              {user.active ? "Ativo" : "Inativo"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="sm" onClick={() => handleEdit(user)} data-testid={`btn-edit-user-${user.id}`}>
                                <Edit className="w-4 h-4" />
                              </Button>
                              {user.id !== currentUser?.id && (
                                <Button variant="ghost" size="sm" onClick={() => handleDelete(user.id)} data-testid={`btn-delete-user-${user.id}`}>
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="permissoes" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Gerenciar Permissões</CardTitle>
                <CardDescription>
                  Defina as permissões de acesso para cada usuário. Administradores têm acesso total automaticamente.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Devotos</TableHead>
                      <TableHead>Relatórios</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          Carregando...
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((user) => (
                        <TableRow key={user.id} data-testid={`row-perm-${user.id}`}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{user.name}</div>
                              <div className="text-sm text-muted-foreground">{user.username}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={user.role === "admin" ? "badge-admin" : "badge-user"}>
                              {user.role === "admin" ? "Admin" : "Usuário"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {user.role === "admin" ? (
                              <Badge className="badge-full">Acesso Total</Badge>
                            ) : (
                              <div className="flex gap-1">
                                {user.permissions?.dizimistas_edit ? (
                                  <Badge className="badge-edit">Editar</Badge>
                                ) : user.permissions?.dizimistas_view ? (
                                  <Badge className="badge-view">Visualizar</Badge>
                                ) : (
                                  <Badge variant="outline">Nenhum</Badge>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            {user.role === "admin" ? (
                              <Badge className="badge-full">Acesso Total</Badge>
                            ) : (
                              <div className="flex gap-1">
                                {user.permissions?.relatorios_edit ? (
                                  <Badge className="badge-edit">Editar</Badge>
                                ) : user.permissions?.relatorios_view ? (
                                  <Badge className="badge-view">Visualizar</Badge>
                                ) : (
                                  <Badge variant="outline">Nenhum</Badge>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {user.role !== "admin" && (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => openPermissionsDialog(user)}
                                data-testid={`btn-perm-${user.id}`}
                              >
                                <Settings className="w-4 h-4 mr-2" />
                                Configurar
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Permissions Dialog */}
            <Dialog open={permissionsDialogOpen} onOpenChange={setPermissionsDialogOpen}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Configurar Permissões</DialogTitle>
                  <DialogDescription>
                    Defina as permissões para {selectedUser?.name}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-6 py-4 max-h-[400px] overflow-y-auto">
                  {/* Dashboard */}
                  <div className="space-y-4">
                    <h4 className="font-medium flex items-center gap-2">
                      <Home className="w-4 h-4" />
                      Dashboard
                    </h4>
                    <div className="ml-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="dashboard_view" className="cursor-pointer">Visualizar</Label>
                        <Switch
                          id="dashboard_view"
                          checked={permissions.dashboard_view}
                          onCheckedChange={(checked) => setPermissions({ ...permissions, dashboard_view: checked })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Dizimistas */}
                  <div className="space-y-4">
                    <h4 className="font-medium flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Devotos
                    </h4>
                    <div className="ml-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="dizimistas_view" className="cursor-pointer">Visualizar</Label>
                        <Switch
                          id="dizimistas_view"
                          data-testid="switch-dizimistas-view"
                          checked={permissions.dizimistas_view}
                          onCheckedChange={(checked) => setPermissions({ ...permissions, dizimistas_view: checked })}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label htmlFor="dizimistas_edit" className="cursor-pointer">Editar / Criar / Excluir</Label>
                        <Switch
                          id="dizimistas_edit"
                          data-testid="switch-dizimistas-edit"
                          checked={permissions.dizimistas_edit}
                          onCheckedChange={(checked) => setPermissions({ ...permissions, dizimistas_edit: checked, dizimistas_view: checked || permissions.dizimistas_view })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Contribuições */}
                  <div className="space-y-4">
                    <h4 className="font-medium flex items-center gap-2">
                      <DollarSign className="w-4 h-4" />
                      Contribuições
                    </h4>
                    <div className="ml-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="contribuicoes_view" className="cursor-pointer">Visualizar</Label>
                        <Switch
                          id="contribuicoes_view"
                          checked={permissions.contribuicoes_view}
                          onCheckedChange={(checked) => setPermissions({ ...permissions, contribuicoes_view: checked })}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label htmlFor="contribuicoes_edit" className="cursor-pointer">Editar / Criar / Excluir</Label>
                        <Switch
                          id="contribuicoes_edit"
                          checked={permissions.contribuicoes_edit}
                          onCheckedChange={(checked) => setPermissions({ ...permissions, contribuicoes_edit: checked, contribuicoes_view: checked || permissions.contribuicoes_view })}
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* Relatórios */}
                  <div className="space-y-4">
                    <h4 className="font-medium flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Relatórios
                    </h4>
                    <div className="ml-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="relatorios_view" className="cursor-pointer">Visualizar</Label>
                        <Switch
                          id="relatorios_view"
                          data-testid="switch-relatorios-view"
                          checked={permissions.relatorios_view}
                          onCheckedChange={(checked) => setPermissions({ ...permissions, relatorios_view: checked })}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label htmlFor="relatorios_edit" className="cursor-pointer">Editar</Label>
                        <Switch
                          id="relatorios_edit"
                          data-testid="switch-relatorios-edit"
                          checked={permissions.relatorios_edit}
                          onCheckedChange={(checked) => setPermissions({ ...permissions, relatorios_edit: checked, relatorios_view: checked || permissions.relatorios_view })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setPermissionsDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleSavePermissions} data-testid="btn-salvar-permissoes">
                    Salvar Permissões
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

// Fluxo de Caixa Page (matriz quinzenal estilo planilha)
const FluxoCaixaPage = () => {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission("fluxo_caixa", "edit");

  const [quinzenas, setQuinzenas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);
  const [editingCell, setEditingCell] = useState(null); // { idx, key }
  const [setupData, setSetupData] = useState({
    data_inicial: new Date().toISOString().split('T')[0],
    quantidade: 14,
    saldo_inicial: 0
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API}/fluxo-quinzenal`);
      setQuinzenas(res.data);
    } catch (err) {
      toast.error("Erro ao carregar fluxo de caixa");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  const formatDate = (d) => {
    if (!d) return "";
    const parts = d.split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d;
  };

  const entradaFields = [
    { key: "doacoes", label: "Doações" },
    { key: "eventos", label: "Eventos" },
    { key: "previsao_devoto", label: "Previsão Devoto" },
  ];

  const pagamentoFields = [
    { key: "empreiteira", label: "Empreiteira" },
    { key: "som", label: "Som" },
    { key: "marmoraria", label: "Marmoraria" },
    { key: "mat_construcao", label: "Mat. Construção" },
    { key: "acabamento", label: "Acabamento" },
    { key: "pintura", label: "Pintura" },
    { key: "marceneiro", label: "Marceneiro" },
    { key: "cruz_iluminacao", label: "Cruz / Iluminação" },
    { key: "outros", label: "Outros" },
  ];

  // Cálculos derivados
  const totalEntradas = (q) => entradaFields.reduce((s, f) => s + (q[f.key] || 0), 0);
  const totalPagamentos = (q) => pagamentoFields.reduce((s, f) => s + (q[f.key] || 0), 0);

  // Saldo final por quinzena (cumulativo)
  const saldos = useMemo(() => {
    let saldoAnterior = 0;
    return quinzenas.map((q, idx) => {
      const caixa = idx === 0 ? (q.saldo_inicial || 0) : saldoAnterior;
      const saldoFinal = caixa + totalEntradas(q) - totalPagamentos(q);
      saldoAnterior = saldoFinal;
      return { caixa, totalEntradas: totalEntradas(q), totalPagamentos: totalPagamentos(q), saldoFinal };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quinzenas]);

  const handleCellChange = (idx, key, value) => {
    setQuinzenas(prev => prev.map((q, i) => i === idx ? { ...q, [key]: parseFloat(value) || 0 } : q));
  };

  const handleCellBlur = async (idx, key) => {
    if (!canEdit) return;
    const q = quinzenas[idx];
    try {
      await axios.put(`${API}/fluxo-quinzenal/${q.id}`, { [key]: q[key] });
    } catch {
      toast.error("Erro ao salvar");
    }
  };

  const EditableCell = ({ idx, fieldKey, value }) => {
    const isEditing = editingCell?.idx === idx && editingCell?.key === fieldKey;
    if (!canEdit) return <span>{formatCurrency(value)}</span>;
    if (isEditing) {
      return (
        <input
          autoFocus
          type="number"
          step="0.01"
          className="w-full text-right bg-transparent border-none focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-2 py-1"
          defaultValue={value || 0}
          onChange={(e) => handleCellChange(idx, fieldKey, e.target.value)}
          onBlur={() => { setEditingCell(null); handleCellBlur(idx, fieldKey); }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        />
      );
    }
    return (
      <button
        type="button"
        onClick={() => setEditingCell({ idx, key: fieldKey })}
        className="w-full text-right px-2 py-1 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded text-foreground"
      >
        {formatCurrency(value)}
      </button>
    );
  };

  const handleGerar = async () => {
    try {
      await axios.post(`${API}/fluxo-quinzenal/gerar`, setupData);
      toast.success("Quinzenas geradas!");
      setSetupOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erro ao gerar");
    }
  };

  const handleLimpar = async () => {
    if (!window.confirm("Excluir TODAS as quinzenas? Esta ação não pode ser desfeita.")) return;
    try {
      await Promise.all(quinzenas.map(q => axios.delete(`${API}/fluxo-quinzenal/${q.id}`)));
      toast.success("Quinzenas removidas");
      fetchData();
    } catch {
      toast.error("Erro ao limpar");
    }
  };

  const saldoFinalGeral = saldos.length > 0 ? saldos[saldos.length - 1].saldoFinal : 0;
  const totalEntradasGeral = quinzenas.reduce((s, q) => s + totalEntradas(q), 0);
  const totalPagamentosGeral = quinzenas.reduce((s, q) => s + totalPagamentos(q), 0);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Fluxo de Caixa</h1>
            <p className="text-muted-foreground">Planilha quinzenal de entradas, pagamentos e saldos</p>
          </div>
          {canEdit && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={async () => {
                try {
                  const res = await axios.get(`${API}/fluxo-quinzenal/export/excel`, { responseType: 'blob' });
                  const url = window.URL.createObjectURL(new Blob([res.data]));
                  const link = document.createElement('a');
                  link.href = url;
                  link.setAttribute('download', 'fluxo_caixa.xlsx');
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  window.URL.revokeObjectURL(url);
                } catch {
                  toast.error("Erro ao exportar");
                }
              }} data-testid="btn-exportar-fluxo">
                <Download className="w-4 h-4 mr-2" />Exportar Excel
              </Button>
              {quinzenas.length === 0 ? (
                <Button onClick={() => setSetupOpen(true)} data-testid="btn-gerar-quinzenas">
                  <Plus className="w-4 h-4 mr-2" />Gerar Quinzenas
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={() => setSetupOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />Adicionar Período
                  </Button>
                  <Button variant="destructive" onClick={handleLimpar}>
                    <Trash2 className="w-4 h-4 mr-2" />Limpar Tudo
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Cards resumo */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Saldo Final Projetado</CardTitle></CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${saldoFinalGeral >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(saldoFinalGeral)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Saldo Inicial</CardTitle></CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(quinzenas[0]?.saldo_inicial || 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total Entradas</CardTitle></CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(totalEntradasGeral)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total Pagamentos</CardTitle></CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{formatCurrency(totalPagamentosGeral)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Matriz */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            {loading ? (
              <div className="p-8 text-center text-muted-foreground">Carregando...</div>
            ) : quinzenas.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <p className="mb-4">Nenhuma quinzena cadastrada.</p>
                {canEdit && <Button onClick={() => setSetupOpen(true)}><Plus className="w-4 h-4 mr-2" />Gerar Quinzenas</Button>}
              </div>
            ) : (
              <table className="w-full text-sm border-collapse" data-testid="tabela-fluxo">
                <thead>
                  <tr className="bg-muted">
                    <th className="text-left p-3 font-semibold sticky left-0 bg-muted z-10 min-w-[180px] border-b">Categoria</th>
                    {quinzenas.map((q, idx) => (
                      <th key={q.id} className="text-center p-3 font-semibold border-b min-w-[120px]">
                        <div className="text-xs text-muted-foreground">Quinzena {idx + 1}</div>
                        <div>{formatDate(q.data)}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* CAIXA */}
                  <tr className="bg-blue-50 dark:bg-blue-950/30 font-semibold">
                    <td className="p-3 sticky left-0 bg-blue-50 dark:bg-blue-950/30 z-10 border-b">CAIXA (Saldo Anterior)</td>
                    {saldos.map((s, idx) => (
                      <td key={`caixa-${quinzenas[idx]?.id || idx}`} className="p-1 text-right border-b">
                        {idx === 0 ? (
                          <EditableCell idx={0} fieldKey="saldo_inicial" value={quinzenas[0].saldo_inicial || 0} />
                        ) : formatCurrency(s.caixa)}
                      </td>
                    ))}
                  </tr>

                  {/* Cabeçalho ENTRADAS */}
                  <tr className="bg-green-100 dark:bg-green-950/40">
                    <td className="p-3 sticky left-0 bg-green-100 dark:bg-green-950/40 z-10 font-bold text-green-900 dark:text-green-200 border-b" colSpan={quinzenas.length + 1}>ENTRADAS</td>
                  </tr>
                  {entradaFields.map(field => (
                    <tr key={field.key} className="hover:bg-muted/30">
                      <td className="p-3 sticky left-0 bg-background z-10 border-b">{field.label}</td>
                      {quinzenas.map((q, idx) => (
                        <td key={q.id} className="p-1 text-right border-b">
                          <EditableCell idx={idx} fieldKey={field.key} value={q[field.key]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-green-50 dark:bg-green-950/20 font-semibold">
                    <td className="p-3 sticky left-0 bg-green-50 dark:bg-green-950/20 z-10 border-b">Total Entradas</td>
                    {saldos.map((s, idx) => (
                      <td key={`total-entradas-${quinzenas[idx]?.id || idx}`} className="p-3 text-right text-green-700 dark:text-green-400 border-b">{formatCurrency(s.totalEntradas)}</td>
                    ))}
                  </tr>

                  {/* Cabeçalho PAGAMENTOS */}
                  <tr className="bg-red-100 dark:bg-red-950/40">
                    <td className="p-3 sticky left-0 bg-red-100 dark:bg-red-950/40 z-10 font-bold text-red-900 dark:text-red-200 border-b" colSpan={quinzenas.length + 1}>PAGAMENTOS</td>
                  </tr>
                  {pagamentoFields.map(field => (
                    <tr key={field.key} className="hover:bg-muted/30">
                      <td className="p-3 sticky left-0 bg-background z-10 border-b">{field.label}</td>
                      {quinzenas.map((q, idx) => (
                        <td key={q.id} className="p-1 text-right border-b">
                          <EditableCell idx={idx} fieldKey={field.key} value={q[field.key]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-red-50 dark:bg-red-950/20 font-semibold">
                    <td className="p-3 sticky left-0 bg-red-50 dark:bg-red-950/20 z-10 border-b">Total Pagamentos</td>
                    {saldos.map((s, idx) => (
                      <td key={`total-pagamentos-${quinzenas[idx]?.id || idx}`} className="p-3 text-right text-red-700 dark:text-red-400 border-b">{formatCurrency(s.totalPagamentos)}</td>
                    ))}
                  </tr>

                  {/* SALDO FINAL */}
                  <tr className="bg-yellow-100 dark:bg-yellow-950/40 font-bold">
                    <td className="p-3 sticky left-0 bg-yellow-100 dark:bg-yellow-950/40 z-10">SALDO FINAL</td>
                    {saldos.map((s, idx) => (
                      <td key={`saldo-final-${quinzenas[idx]?.id || idx}`} className={`p-3 text-right ${s.saldoFinal >= 0 ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`} data-testid={`saldo-${idx}`}>
                        {formatCurrency(s.saldoFinal)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground">
          💡 Clique em qualquer célula numérica para editar. O valor é salvo automaticamente ao sair do campo. SALDO FINAL é calculado: CAIXA + Total Entradas − Total Pagamentos.
        </p>

        {/* Setup Dialog */}
        <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Gerar Quinzenas</DialogTitle>
              <DialogDescription>Gera N períodos de 14 dias a partir da data inicial</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Data Inicial</Label>
                <Input type="date" value={setupData.data_inicial} onChange={(e) => setSetupData({ ...setupData, data_inicial: e.target.value })} data-testid="setup-data" />
              </div>
              <div className="space-y-2">
                <Label>Quantidade de Quinzenas</Label>
                <Input type="number" min="1" max="60" value={setupData.quantidade} onChange={(e) => setSetupData({ ...setupData, quantidade: parseInt(e.target.value) || 1 })} data-testid="setup-qtd" />
              </div>
              {quinzenas.length === 0 && (
                <div className="space-y-2">
                  <Label>Saldo Inicial (R$)</Label>
                  <Input type="number" step="0.01" value={setupData.saldo_inicial} onChange={(e) => setSetupData({ ...setupData, saldo_inicial: parseFloat(e.target.value) || 0 })} data-testid="setup-saldo" />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSetupOpen(false)}>Cancelar</Button>
              <Button onClick={handleGerar} data-testid="btn-confirmar-gerar">Gerar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};


// App
function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/dizimistas" element={<ProtectedRoute><DizimistasPage /></ProtectedRoute>} />
          <Route path="/contribuicoes" element={<ProtectedRoute><ContribuicoesPage /></ProtectedRoute>} />
          <Route path="/fluxo-caixa" element={<ProtectedRoute><FluxoCaixaPage /></ProtectedRoute>} />
          <Route path="/configuracoes" element={<ProtectedRoute><ConfiguracoesPage /></ProtectedRoute>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
