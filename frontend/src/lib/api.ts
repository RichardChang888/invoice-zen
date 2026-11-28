export type Client = {
  id: number;
  createdAt: string;
  updatedAt: string;
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxNumber?: string;
};
export type Item = {
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal?: number;
};
export type Payment = {
  id: number;
  amount: number;
  paymentDate: string;
  reflectedAt: string;
  method: string;
  reference?: string;
};
export type CreditNote = {
  id: number;
  creditNoteNumber: string;
  amount: number;
  reason: string;
  issueDate: string;
  createdAt: string;
};
export type InvoiceTemplateKey =
  | "CLASSIC" | "MODERN" | "MINIMAL" | "BOLD" | "EXECUTIVE"
  | "EDITORIAL" | "COMPACT" | "STUDIO" | "LEDGER" | "NOIR";
export type Invoice = {
  id: number;
  version: number;
  invoiceNumber: string;
  createdByUserId?: string;
  createdByName: string;
  createdByEmail?: string;
  updatedByUserId?: string;
  updatedByName: string;
  updatedByEmail?: string;
  createdAt: string;
  updatedAt: string;
  client: Client;
  status: "DRAFT" | "SENT" | "PARTIALLY_PAID" | "PAID" | "CREDITED" | "VOID";
  issueDate: string;
  dueDate: string;
  currency: string;
  taxRate: number;
  discount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  amountPaid: number;
  creditedAmount: number;
  balanceDue: number;
  amountOwedToClient: number;
  notes?: string;
  paymentTerms?: string;
  templateKey: InvoiceTemplateKey;
  items: Item[];
  payments: Payment[];
  creditNotes: CreditNote[];
  business: {
    name: string; email?: string; phone?: string; address?: string; taxNumber?: string; website?: string;
    bankName?: string; bankAccountName?: string; bankAccountNumber?: string; bankBranchCode?: string; logoShape?: string;
  };
  immutableDocumentAvailable: boolean;
};
export type Summary = {
  invoiceCount: number;
  clientCount: number;
  overdueCount: number;
  currencies: Array<{currency:string;invoiceCount:number;outstanding:number;paid:number;credited:number;overdueCount:number}>;
};
export type Paged<T> = {content:T[];page:number;size:number;totalElements:number;totalPages:number;last:boolean};
export type AuditEvent = {id:number;action:string;details?:string;actorUserId?:string;actorName:string;createdAt:string};
export type InvoiceRequest = {version?:number;clientId:number;issueDate:string;dueDate:string;currency:string;taxRate:number;discount:number;notes:string;paymentTerms:string;templateKey:InvoiceTemplateKey;items:Array<Pick<Item,"description"|"quantity"|"unitPrice">>};
export type PaymentRequest = {amount:number;paymentDate:string;reflectedAt:string;method:string;reference:string};
export type CreditRequest = {amount:number;issueDate:string;reason:string};
export type TeamUserRequest = {fullName:string;email:string;phone:string;password:string;role:TeamUser["role"]};
export type Company = {
  id: number;
  name: string;
  email?: string;
  taxNumber?: string;
  address?: string;
  phone?: string;
  website?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankBranchCode?: string;
  invoicePrefix: string;
  defaultTaxRate: number;
  logoPresent: boolean;
  logoShape: "ROUND" | "SQUARE";
  defaultInvoiceTemplate: InvoiceTemplateKey;
  timezone: string;
};
export type User = {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  companyId: number;
  companyName: string;
};
export type TeamUser = {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: "ADMIN" | "USER";
  active: boolean;
  createdAt: string;
};
export type AuthResponse = { passwordChangeRequired: boolean; user: User };
export type SessionView = { passwordChangeRequired: boolean; user: User };
export class ApiError extends Error {
  constructor(message: string, public status: number, public retryAfterSeconds?: number) {
    super(message);
    this.name = "ApiError";
  }
}
const TOKEN_KEY = "invoicezen_token";
const REFRESH_KEY = "invoicezen_refresh_token";
const PASSWORD_CHANGE_KEY = "invoicezen_password_change_required";
export const authStore = {
  passwordChangeRequired: () => localStorage.getItem(PASSWORD_CHANGE_KEY) === "true",
  setPasswordChangeRequired: (required: boolean) => localStorage.setItem(PASSWORD_CHANGE_KEY, String(required)),
  clear: () => localStorage.removeItem(PASSWORD_CHANGE_KEY),
};
let csrfToken = "";
const ensureCsrf = async () => {
  if (csrfToken) return csrfToken;
  const response = await fetch("/api/auth/csrf", { credentials: "same-origin" });
  if (!response.ok) throw new Error("Could not initialise request security");
  csrfToken = (await response.json() as { token: string }).token;
  return csrfToken;
};
const request = async <T>(path: string, options?: RequestInit, retry = true): Promise<T> => {
  const method = (options?.method || "GET").toUpperCase();
  const changing = !["GET", "HEAD", "OPTIONS"].includes(method);
  const headers = new Headers(options?.headers);
  headers.set("Content-Type", "application/json");
  if (changing) headers.set("X-XSRF-TOKEN", await ensureCsrf());
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: "same-origin",
    headers,
  });
  const isAuthAttempt = path === "/auth/login" || path === "/auth/signup";
  if (response.status === 401 && !isAuthAttempt && path !== "/auth/refresh" && retry) {
    const refreshed = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin", headers: { "X-XSRF-TOKEN": await ensureCsrf() } });
    if (refreshed.ok) { const session = await refreshed.json() as AuthResponse; authStore.setPasswordChangeRequired(session.passwordChangeRequired); return request<T>(path, options, false); }
  }
  if (response.status === 401 && !isAuthAttempt) {
    authStore.clear(); window.dispatchEvent(new Event("invoicezen:unauthorized"));
  }
  if (!response.ok) {
    const e = await response.json().catch(() => ({})) as { message?: string; error?: string; retryAfterSeconds?: number };
    const fallback =
      isAuthAttempt && (response.status === 401 || response.status === 403)
        ? "Email or password is incorrect"
        : response.status >= 500
          ? "The service is temporarily unavailable. Please try again."
          : "The request could not be completed";
    throw new ApiError(e.message || e.error || fallback, response.status, e.retryAfterSeconds);
  }
  return response.status === 204 ? (undefined as T) : response.json();
};
const logoRequest = async (method = "GET", file?: File, shape?: "ROUND" | "SQUARE") => {
  const body = file ? new FormData() : undefined;
  if (file) body!.append("file", file);
  if (shape) body!.append("shape", shape);
  const response = await fetch("/api/company/logo", {
    method,
    body,
    credentials: "same-origin",
    headers: method === "GET" ? undefined : { "X-XSRF-TOKEN": await ensureCsrf() },
  });
  if (!response.ok) {
    const e = await response.json().catch(() => ({}));
    throw new Error(e.message || "Could not process logo");
  }
  return method === "GET"
    ? response.blob()
    : response.status === 204
      ? undefined
      : response.json();
};
const profilePhotoRequest = async (method = "GET", file?: File) => {
  const body = file ? new FormData() : undefined;
  if (file) body!.append("file", file);
  const response = await fetch("/api/profile/photo", {
    method,
    body,
    credentials: "same-origin",
    headers: method === "GET" ? undefined : { "X-XSRF-TOKEN": await ensureCsrf() },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || "Could not process profile photo");
  }
  return method === "GET" ? response.blob() : undefined;
};
export const api = {
  signup: (body: unknown) =>
    request<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: unknown) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  me: () => request<SessionView>("/auth/me"),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  changePassword: (body: { currentPassword: string; newPassword: string }) => request<void>("/auth/password", { method: "PUT", body: JSON.stringify(body) }),
  updateProfile: (body: { fullName: string; email: string; phone: string }) => request<User>("/profile", { method: "PUT", body: JSON.stringify(body) }),
  profilePhoto: () => profilePhotoRequest() as Promise<Blob>,
  uploadProfilePhoto: (file: File) => profilePhotoRequest("PUT", file) as Promise<void>,
  removeProfilePhoto: () => profilePhotoRequest("DELETE") as Promise<void>,
  lockStatus: () => request<{ configured: boolean; locked: boolean }>("/profile/lock"),
  setLockPin: (pin: string) => request<{ configured: boolean }>("/profile/lock", { method: "PUT", body: JSON.stringify({ pin }) }),
  lockWorkspace: () => request<void>("/profile/lock/activate", { method: "POST" }),
  verifyLockPin: (pin: string) => request<void>("/profile/lock/verify", { method: "POST", body: JSON.stringify({ pin }) }),
  company: () => request<Company>("/company"),
  saveCompany: (body: Company) =>
    request<Company>("/company", { method: "PUT", body: JSON.stringify(body) }),
  companyLogo: () => logoRequest() as Promise<Blob>,
  uploadCompanyLogo: (file: File, shape: "ROUND" | "SQUARE") =>
    logoRequest("PUT", file, shape) as Promise<Company>,
  removeCompanyLogo: () => logoRequest("DELETE"),
  clients: (page=0,size=25,query="") => request<Paged<Client>>(`/clients?page=${page}&size=${size}&query=${encodeURIComponent(query)}`),
  saveClient: (body: Omit<Client, "id" | "createdAt" | "updatedAt">) =>
    request<Client>("/clients", { method: "POST", body: JSON.stringify(body) }),
  updateClient: (id: number, body: Omit<Client, "id" | "createdAt" | "updatedAt">) =>
    request<Client>(`/clients/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  archiveClient: (id:number) => request<void>(`/clients/${id}`,{method:"DELETE"}),
  invoices: (page=0,size=25,query="",status="") => request<Paged<Invoice>>(`/invoices?page=${page}&size=${size}&query=${encodeURIComponent(query)}${status?`&status=${status}`:""}`),
  invoice: (id:number) => request<Invoice>(`/invoices/${id}`),
  invoiceActivity: (id:number) => request<AuditEvent[]>(`/invoices/${id}/activity`),
  invoiceDocumentUrl: (id:number) => `/api/invoices/${id}/document`,
  invoiceLogoUrl: (id:number) => `/api/invoices/${id}/logo`,
  invoiceUserPhotoUrl: (id:number, userId:string) => `/api/invoices/${id}/users/${userId}/photo`,
  createInvoice: (body: InvoiceRequest) =>
    request<Invoice>("/invoices", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateInvoice: (id: number, body: InvoiceRequest) =>
    request<Invoice>(`/invoices/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteInvoice: (id: number) => request<void>(`/invoices/${id}`, { method: "DELETE" }),
  setStatus: (id: number, status: Invoice["status"]) =>
    request<Invoice>(`/invoices/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  recordPayment: (id: number, body: PaymentRequest) =>
    request<Invoice>(`/invoices/${id}/payments`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updatePayment: (id: number, paymentId: number, body: PaymentRequest) =>
    request<Invoice>(`/invoices/${id}/payments/${paymentId}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deletePayment: (id: number, paymentId: number) =>
    request<Invoice>(`/invoices/${id}/payments/${paymentId}`, { method: "DELETE" }),
  issueCreditNote: (id: number, body: CreditRequest) =>
    request<Invoice>(`/invoices/${id}/credit-notes`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  summary: () => request<Summary>("/dashboard"),
  team: () => request<TeamUser[]>("/team"),
  addTeamUser: (body: TeamUserRequest) => request<TeamUser>("/team", { method: "POST", body: JSON.stringify(body) }),
  updateTeamUser: (id: string, body: { fullName: string; email: string; phone: string }) => request<TeamUser>(`/team/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  setTeamRole: (id: string, role: TeamUser["role"]) => request<TeamUser>(`/team/${id}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
  setTeamStatus: (id: string, active: boolean) => request<TeamUser>(`/team/${id}/status`, { method: "PATCH", body: JSON.stringify({ active }) }),
  removeTeamUser: (id: string) => request<void>(`/team/${id}`, { method: "DELETE" }),
};
