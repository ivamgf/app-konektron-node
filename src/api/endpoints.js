// Rotas da API KonekTron v1 (ver /api/v1/docs/)
import { api } from './client.js';

export const authApi = {
  register: (body) => api.post('/auth/register', body, { auth: false }),
  login: (body) => api.post('/auth/login', body, { auth: false }),
  google: (body) => api.post('/auth/google', body, { auth: false }), // { credential, acceptTerms? }
  verifyEmail: (token) => api.post('/auth/verify-email', { token }, { auth: false }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }, { auth: false }),
  resetPassword: (body) => api.post('/auth/reset-password', body, { auth: false }),
  logout: (body) => api.post('/auth/logout', body),
  me: () => api.get('/auth/me'),
  changePassword: (body) => api.post('/auth/change-password', body),
  resendVerification: () => api.post('/auth/resend-verification'),
  // { password } ou, em conta só Google, { confirmEmail }
  deleteAccount: (body) => api.del('/auth/me', body),
};

export const profileApi = {
  get: () => api.get('/profiles/me'),
  update: (body) => api.patch('/profiles/me', body),
};

export const engineeringApi = {
  sections: () => api.get('/engineering/sections'),
};

export const projectsApi = {
  list: (query) => api.get('/projects', query),
  get: (id) => api.get(`/projects/${id}`),
  create: (body) => api.post('/projects', body),
  update: (id, body) => api.patch(`/projects/${id}`, body),
  remove: (id) => api.del(`/projects/${id}`),
  // auditoria do uso de IA num campo (sem o texto nem a chave): { feature, mode, provider, model }
  aiUsage: (id, body) => api.post(`/projects/${id}/ai-usage`, body),
  // compartilhamento: o dono convida pelo e-mail com acesso 'project' (o projeto inteiro) ou 'kanban'
  members: (id) => api.get(`/projects/${id}/members`),
  addMember: (id, body) => api.post(`/projects/${id}/members`, body),
  updateMember: (id, memberId, access) => api.patch(`/projects/${id}/members/${memberId}`, { access }),
  removeMember: (id, memberId) => api.del(`/projects/${id}/members/${memberId}`),
};

export const systemAnalysisApi = {
  overview: (pid) => api.get(`/projects/${pid}/system-analysis`),
  report: (pid) => api.get(`/projects/${pid}/system-analysis/report`),
  analysis: (pid) => api.get(`/projects/${pid}/system-analysis/analysis`),
  updateAnalysis: (pid, body) => api.patch(`/projects/${pid}/system-analysis/analysis`, body),
  // modelos de projeto: aplicar não apaga nada e não duplica (códigos e títulos existentes são pulados)
  templates: (pid) => api.get(`/projects/${pid}/system-analysis/templates`),
  applyTemplate: (pid, key) => api.post(`/projects/${pid}/system-analysis/templates/${key}/apply`),
  // modelos próprios do usuário: arquivo JSON (exemplo em templateExample) ou cópia do projeto atual
  templateExample: (pid) => api.get(`/projects/${pid}/system-analysis/templates/example`),
  createTemplate: (pid, body) => api.post(`/projects/${pid}/system-analysis/templates`, body),
  templateFromProject: (pid, body) => api.post(`/projects/${pid}/system-analysis/templates/from-project`, body),
  exportTemplate: (pid, id) => api.get(`/projects/${pid}/system-analysis/templates/${id}`),
  deleteTemplate: (pid, id) => api.del(`/projects/${pid}/system-analysis/templates/${id}`),
};

export const crispdmApi = {
  overview: (pid) => api.get(`/projects/${pid}/crisp-dm`),
  report: (pid) => api.get(`/projects/${pid}/crisp-dm/report`),
  phases: (pid) => api.get(`/projects/${pid}/crisp-dm/phases`),
  updatePhase: (pid, phase, body) => api.patch(`/projects/${pid}/crisp-dm/phases/${phase}`, body),
  // lista de datasets lida de um CSV: tudo ou nada; nomes que já existem são pulados ({ created, skipped })
  importDatasets: (pid, datasets) => api.post(`/projects/${pid}/crisp-dm/datasets/import`, { datasets }),
};

// Seções para qualquer tipo de projeto. Os cadastros usam resourceApi (abaixo).
export const ontologiesApi = {
  summary: (pid) => api.get(`/projects/${pid}/ontologies/summary`),
};

export const bpmApi = {
  overview: (pid) => api.get(`/projects/${pid}/bpm`),
};

export const commonkadsApi = {
  overview: (pid) => api.get(`/projects/${pid}/commonkads`),
  report: (pid) => api.get(`/projects/${pid}/commonkads/report`),
  worksheets: (pid) => api.get(`/projects/${pid}/commonkads/worksheets`),
  worksheet: (pid, key) => api.get(`/projects/${pid}/commonkads/worksheets/${key}`),
  updateWorksheet: (pid, key, body) => api.patch(`/projects/${pid}/commonkads/worksheets/${key}`, body),
};

// Pontos de Função (projetos software) e Scrum (qualquer projeto)
export const fpApi = {
  overview: (pid) => api.get(`/projects/${pid}/function-points`),
  summary: (pid, id) => api.get(`/projects/${pid}/function-points/counts/${id}/summary`),
};

export const scrumApi = {
  overview: (pid) => api.get(`/projects/${pid}/scrum`),
  settings: (pid) => api.get(`/projects/${pid}/scrum/settings`),
  updateSettings: (pid, body) => api.patch(`/projects/${pid}/scrum/settings`, body),
  sprint: (pid, id) => api.get(`/projects/${pid}/scrum/sprints/${id}/detail`),
  // publica no Kanban as tasks da sprint que ainda não estão lá (devolve a sprint atualizada)
  publishKanban: (pid, id, body) => api.post(`/projects/${pid}/scrum/sprints/${id}/publish-kanban`, body),
  moveItem: (pid, id, position) => api.post(`/projects/${pid}/scrum/items/${id}/move`, { position }),
};

// Planos e assinaturas (Asaas): assinar devolve o link da fatura (Pix, boleto ou cartão)
export const billingApi = {
  plans: () => api.get('/billing/plans', undefined, { auth: false }),
  subscription: () => api.get('/billing/subscription'),
  // acceptTerms: o usuário marcou o aceite dos termos e da cobrança mensal
  subscribe: (body) => api.post('/billing/subscribe', { ...body, acceptTerms: true }),
  refresh: () => api.post('/billing/subscription/refresh'),
  cancel: () => api.post('/billing/subscription/cancel'),
};

// Formulário de contato (público; com sessão, a mensagem fica ligada ao usuário)
export const contactApi = {
  send: (body) => api.post('/contact', body),
};

// Arquivo anexado a um registro (ontologia, diagrama BPMN): <caminho do registro>/file
export const fileApi = (itemPath) => ({
  upload: (file) => api.upload(`${itemPath}/file`, file),
  download: () => api.blob(`${itemPath}/file`),
  remove: () => api.del(`${itemPath}/file`),
});

// Kanban (qualquer tipo de projeto). Os movimentos devolvem o quadro atualizado.
export const kanbanApi = {
  board: (pid) => api.get(`/projects/${pid}/kanban`),
  createColumn: (pid, body) => api.post(`/projects/${pid}/kanban/columns`, body),
  updateColumn: (pid, id, body) => api.patch(`/projects/${pid}/kanban/columns/${id}`, body),
  removeColumn: (pid, id) => api.del(`/projects/${pid}/kanban/columns/${id}`),
  moveColumn: (pid, id, position) => api.post(`/projects/${pid}/kanban/columns/${id}/move`, { position }),
  createCard: (pid, body) => api.post(`/projects/${pid}/kanban/cards`, body),
  updateCard: (pid, id, body) => api.patch(`/projects/${pid}/kanban/cards/${id}`, body),
  removeCard: (pid, id) => api.del(`/projects/${pid}/kanban/cards/${id}`),
  moveCard: (pid, id, columnId, position) => api.post(`/projects/${pid}/kanban/cards/${id}/move`, { columnId, position }),
};

// Diagramas (Análise de Sistemas ou projeto de dados) e as versões em imagem (PNG/JPG) de cada um.
// base: /projects/:id/system-analysis/diagrams ou /projects/:id/crisp-dm/diagrams
export const diagramVersionsApi = (base, diagramId) => ({
  list: () => api.get(`${base}/${diagramId}/versions`),
  // { label?, notes? } vão na query; a imagem vai no corpo
  upload: (file, query) => api.upload(`${base}/${diagramId}/versions`, file, { method: 'POST', query }),
  update: (versionId, body) => api.patch(`${base}/${diagramId}/versions/${versionId}`, body),
  remove: (versionId) => api.del(`${base}/${diagramId}/versions/${versionId}`),
  image: (versionId) => api.blob(`${base}/${diagramId}/versions/${versionId}/file`),
});

// Gestão de projetos: quadros próprios (Standard/Master), compartilháveis com qualquer conta
const PM = '/pm/boards';
export const pmApi = {
  list: (query) => api.get(PM, query),
  create: (body) => api.post(PM, body),
  board: (id) => api.get(`${PM}/${id}`),
  update: (id, body) => api.patch(`${PM}/${id}`, body),
  remove: (id) => api.del(`${PM}/${id}`),
  members: (id) => api.get(`${PM}/${id}/members`),
  addMember: (id, body) => api.post(`${PM}/${id}/members`, body),
  updateMember: (id, memberId, role) => api.patch(`${PM}/${id}/members/${memberId}`, { role }),
  removeMember: (id, memberId) => api.del(`${PM}/${id}/members/${memberId}`),
  sources: (id) => api.get(`${PM}/${id}/sources`),
  import: (id, body) => api.post(`${PM}/${id}/import`, body),
  createColumn: (id, body) => api.post(`${PM}/${id}/columns`, body),
  updateColumn: (id, columnId, body) => api.patch(`${PM}/${id}/columns/${columnId}`, body),
  removeColumn: (id, columnId) => api.del(`${PM}/${id}/columns/${columnId}`),
  moveColumn: (id, columnId, position) => api.post(`${PM}/${id}/columns/${columnId}/move`, { position }),
  createTask: (id, body) => api.post(`${PM}/${id}/tasks`, body),
  updateTask: (id, taskId, body) => api.patch(`${PM}/${id}/tasks/${taskId}`, body),
  removeTask: (id, taskId) => api.del(`${PM}/${id}/tasks/${taskId}`),
  moveTask: (id, taskId, columnId, position) => api.post(`${PM}/${id}/tasks/${taskId}/move`, { columnId, position }),
  attachments: (id, taskId) => api.get(`${PM}/${id}/tasks/${taskId}/attachments`),
  attach: (id, taskId, file) => api.upload(`${PM}/${id}/tasks/${taskId}/attachments`, file, { method: 'POST' }),
  attachment: (id, taskId, attachmentId) => api.blob(`${PM}/${id}/tasks/${taskId}/attachments/${attachmentId}`),
  removeAttachment: (id, taskId, attachmentId) => api.del(`${PM}/${id}/tasks/${taskId}/attachments/${attachmentId}`),
  pokerSessions: (id) => api.get(`${PM}/${id}/poker`),
  createPoker: (id, body) => api.post(`${PM}/${id}/poker`, body),
  poker: (id, sessionId) => api.get(`${PM}/${id}/poker/${sessionId}`),
  vote: (id, sessionId, value) => api.post(`${PM}/${id}/poker/${sessionId}/vote`, { value }),
  withdraw: (id, sessionId) => api.del(`${PM}/${id}/poker/${sessionId}/vote`),
  reveal: (id, sessionId) => api.post(`${PM}/${id}/poker/${sessionId}/reveal`),
  newRound: (id, sessionId) => api.post(`${PM}/${id}/poker/${sessionId}/round`),
  accept: (id, sessionId, value) => api.post(`${PM}/${id}/poker/${sessionId}/accept`, { value }),
  removePoker: (id, sessionId) => api.del(`${PM}/${id}/poker/${sessionId}`),
};

// CRUD genérico para os recursos que seguem o crudRouter da API
export const resourceApi = (basePath) => ({
  list: (query) => api.get(basePath, query),
  get: (id) => api.get(`${basePath}/${id}`),
  create: (body) => api.post(basePath, body),
  update: (id, body) => api.patch(`${basePath}/${id}`, body),
  remove: (id) => api.del(`${basePath}/${id}`),
});

export const adminApi = {
  summary: () => api.get('/admin/logs/summary'),
  users: (query) => api.get('/admin/users', query),
  updateUser: (id, body) => api.patch(`/admin/users/${id}`, body),
  removeUser: (id) => api.del(`/admin/users/${id}`),
  logs: (query) => api.get('/admin/logs', query),
  messages: (query) => api.get('/admin/contact-messages', query),
  updateMessage: (id, body) => api.patch(`/admin/contact-messages/${id}`, body),
  // a API envia por e-mail ao remetente (SMTP do sistema) e registra a resposta
  replyMessage: (id, message) => api.post(`/admin/contact-messages/${id}/reply`, { message }),
  removeMessage: (id) => api.del(`/admin/contact-messages/${id}`),
};

// Diagnóstico de dados (qualquer projeto): inventários, relatórios de diagnóstico e planos de implantação.
// Os cadastros usam resourceApi(`/projects/:id/data-diagnosis/<tipo>`).
export const dataDiagnosisApi = {
  overview: (pid) => api.get(`/projects/${pid}/data-diagnosis`),
  docs: (pid, kind) => resourceApi(`/projects/${pid}/data-diagnosis/${kind}`),
};
