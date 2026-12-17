import { createBrowserRouter } from 'react-router';
import { GuestOnly, RequireAdmin, RequireAuth } from './auth/guards.jsx';
import Layout from './components/Layout.jsx';
import { AdminLayout, AdminLogs, AdminMessages, AdminSummary, AdminUsers } from './pages/admin/Admin.jsx';
import Dashboard from './pages/app/Dashboard.jsx';
import Engineering from './pages/app/Engineering.jsx';
import Profile from './pages/app/Profile.jsx';
import { Checkout, Plans } from './pages/billing/Billing.jsx';
import { Recover, ResetPassword, Signin, Signup, VerifyEmail } from './pages/auth/AuthPages.jsx';
import {
  DmDatasetDetail, DmDatasets, DmModelDetail, DmModels, DmObjectives, DmOverview, DmPhases, DmPreparation, DmReport,
} from './pages/projects/CrispDm.jsx';
import Kanban from './pages/projects/Kanban.jsx';
import { BpmDiagramDetail, BpmDiagrams, BpmLayout, BpmOverview, BpmProcessDetail, BpmProcesses } from './pages/projects/Bpm.jsx';
import {
  CkAgentDetail, CkAgents, CkCommunication, CkDesign, CkDocument, CkImpact, CkKnowledge, CkKnowledgeDetail, CkKnowledgeModel,
  CkLayout, CkOrganization, CkOverview, CkTaskDetail, CkTasks, CkTransactionDetail,
} from './pages/projects/CommonKads.jsx';
import { DdEditor, DdLayout, DdList, DdOverview } from './pages/projects/DataDiagnosis.jsx';
import { FpCountDetail, FpCounts, FpLayout } from './pages/projects/FunctionPoints.jsx';
import { OnCatalog, OnDetail, OnLayout } from './pages/projects/Ontologies.jsx';
import ProjectLayout, { useProject } from './pages/projects/ProjectLayout.jsx';
import {
  ScrumArtifacts, ScrumBacklog, ScrumEvents, ScrumLayout, ScrumOverview, ScrumProject, ScrumSprintDetail, ScrumSprints,
} from './pages/projects/Scrum.jsx';
import { SaAnalysis, SaOverview, SaReport, SaRequirements, SaUserStories } from './pages/projects/SystemAnalysis.jsx';
import { DiagramDetail, DiagramList } from './pages/projects/Diagrams.jsx';
import { PmBoardPage, PmLayout, PmList, PmPoker, PmPokerRoom, PmSettings } from './pages/pm/Pm.jsx';
import { About, Contacts, Faq, Home, NotFound, Terms } from './pages/public/PublicPages.jsx';

// Visão geral conforme o tipo do projeto
function ProjectOverview() {
  const { project } = useProject();
  return project.type === 'software' ? <SaOverview /> : <DmOverview />;
}

const crumb = (key) => ({ crumb: key });

// Lista com página de detalhe: /<path> e /<path>/:<param> (o id da rota recebe o rótulo do registro)
const detailRoutes = (path, label, list, id, param, detail, detailLabel) => [
  {
    path,
    handle: crumb(label),
    children: [
      { index: true, element: list },
      { id, path: param, element: detail, handle: crumb(detailLabel) },
    ],
  },
];

export const routes = [
  {
    element: <Layout />,
    handle: crumb('nav.home'),
    path: '/',
    children: [
      { index: true, element: <Home /> },
      { path: 'about', element: <About />, handle: crumb('nav.about') },
      { path: 'contacts', element: <Contacts />, handle: crumb('nav.contacts') },
      { path: 'terms', element: <Terms />, handle: crumb('nav.terms') },
      { path: 'faq', element: <Faq />, handle: crumb('nav.faq') },
      { path: 'engineering', element: <Engineering />, handle: crumb('nav.engineering') },
      { path: 'plans', element: <Plans />, handle: crumb('nav.plans') },
      { path: 'verify-email', element: <VerifyEmail />, handle: crumb('auth.verifyTitle') },
      { path: 'reset-password', element: <ResetPassword />, handle: crumb('auth.resetTitle') },
      {
        element: <GuestOnly />,
        children: [
          { path: 'signin', element: <Signin />, handle: crumb('nav.signin') },
          { path: 'signup', element: <Signup />, handle: crumb('nav.signup') },
          { path: 'recover', element: <Recover />, handle: crumb('auth.recoverTitle') },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: 'profile', element: <Profile />, handle: crumb('nav.profile') },
          // Assinatura: resumo do plano, CPF/CNPJ e aceite → fatura no Asaas (Pix, boleto ou cartão)
          { path: 'checkout/:plan', element: <Checkout />, handle: crumb('billing.checkout') },
          {
            path: 'projects',
            handle: crumb('nav.projects'),
            children: [
              { index: true, element: <Dashboard /> },
              {
                id: 'project',
                path: ':projectId',
                element: <ProjectLayout />,
                handle: crumb('nav.projects'),
                children: [
                  { index: true, element: <ProjectOverview /> },
                  // Análise de Sistemas (software)
                  { path: 'analysis', element: <SaAnalysis />, handle: crumb('project.tabs.analysis') },
                  { path: 'requirements', element: <SaRequirements />, handle: crumb('project.tabs.requirements') },
                  { path: 'user-stories', element: <SaUserStories />, handle: crumb('project.tabs.userStories') },
                  // Diagramas com versões em imagem (software: Análise de Sistemas; dados: CRISP-DM)
                  ...detailRoutes('diagrams', 'project.tabs.diagrams', <DiagramList />, 'diagram', ':diagramId', <DiagramDetail />, 'dg.diagram'),
                  {
                    path: 'function-points',
                    element: <FpLayout />,
                    handle: crumb('project.tabs.functionPoints'),
                    children: [
                      { index: true, element: <FpCounts /> },
                      { id: 'fpCount', path: ':countId', element: <FpCountDetail />, handle: crumb('fp.count') },
                    ],
                  },
                  // CRISP-DM (data_analysis)
                  { path: 'phases', element: <DmPhases />, handle: crumb('project.tabs.phases') },
                  { path: 'objectives', element: <DmObjectives />, handle: crumb('project.tabs.objectives') },
                  {
                    path: 'datasets',
                    handle: crumb('project.tabs.datasets'),
                    children: [
                      { index: true, element: <DmDatasets /> },
                      { id: 'dataset', path: ':datasetId', element: <DmDatasetDetail />, handle: crumb('dm.dataset') },
                    ],
                  },
                  { path: 'preparation', element: <DmPreparation />, handle: crumb('project.tabs.preparation') },
                  {
                    path: 'models',
                    handle: crumb('project.tabs.models'),
                    children: [
                      { index: true, element: <DmModels /> },
                      { id: 'model', path: ':modelId', element: <DmModelDetail />, handle: crumb('dm.modelName') },
                    ],
                  },
                  // Ontologias, BPM e CommonKADS (qualquer tipo de projeto)
                  {
                    path: 'ontologies',
                    element: <OnLayout />,
                    handle: crumb('project.tabs.ontologies'),
                    children: [
                      { index: true, element: <OnCatalog /> },
                      { id: 'ontology', path: ':ontologyId', element: <OnDetail />, handle: crumb('on.ontology') },
                    ],
                  },
                  {
                    path: 'bpm',
                    element: <BpmLayout />,
                    handle: crumb('project.tabs.bpm'),
                    children: [
                      { index: true, element: <BpmOverview /> },
                      ...detailRoutes('processes', 'bpm.nav.processes', <BpmProcesses />, 'bpmProcess', ':processId', <BpmProcessDetail />, 'bpm.process'),
                      ...detailRoutes('diagrams', 'bpm.nav.diagrams', <BpmDiagrams />, 'bpmDiagram', ':diagramId', <BpmDiagramDetail />, 'bpm.diagram'),
                    ],
                  },
                  {
                    path: 'commonkads',
                    element: <CkLayout />,
                    handle: crumb('project.tabs.commonkads'),
                    children: [
                      { index: true, element: <CkOverview /> },
                      { path: 'organization', element: <CkOrganization />, handle: crumb('ck.nav.organization') },
                      ...detailRoutes('tasks', 'ck.nav.tasks', <CkTasks />, 'ckTask', ':taskId', <CkTaskDetail />, 'ck.task'),
                      ...detailRoutes('knowledge', 'ck.nav.knowledge', <CkKnowledge />, 'ckKnowledge', ':knowledgeId', <CkKnowledgeDetail />, 'ck.knowledgeItem'),
                      ...detailRoutes('agents', 'ck.nav.agents', <CkAgents />, 'ckAgent', ':agentId', <CkAgentDetail />, 'ck.agent'),
                      { path: 'impact', element: <CkImpact />, handle: crumb('ck.nav.impact') },
                      { path: 'knowledge-model', element: <CkKnowledgeModel />, handle: crumb('ck.nav.knowledgeModel') },
                      ...detailRoutes('communication', 'ck.nav.communication', <CkCommunication />, 'ckTransaction', ':transactionId', <CkTransactionDetail />, 'ck.transaction'),
                      { path: 'design', element: <CkDesign />, handle: crumb('ck.nav.design') },
                      { path: 'document', element: <CkDocument />, handle: crumb('ck.nav.document') },
                    ],
                  },
                  // Scrum (qualquer tipo de projeto)
                  {
                    path: 'scrum',
                    element: <ScrumLayout />,
                    handle: crumb('project.tabs.scrum'),
                    children: [
                      { index: true, element: <ScrumOverview /> },
                      { path: 'project', element: <ScrumProject />, handle: crumb('scrum.nav.project') },
                      { path: 'backlog', element: <ScrumBacklog />, handle: crumb('scrum.nav.backlog') },
                      ...detailRoutes('sprints', 'scrum.nav.sprints', <ScrumSprints />, 'scrumSprint', ':sprintId', <ScrumSprintDetail />, 'scrum.sprint'),
                      { path: 'events', element: <ScrumEvents />, handle: crumb('scrum.nav.events') },
                      { path: 'artifacts', element: <ScrumArtifacts />, handle: crumb('scrum.nav.artifacts') },
                    ],
                  },
                  // Diagnóstico de dados (qualquer tipo de projeto)
                  {
                    path: 'data-diagnosis',
                    element: <DdLayout />,
                    handle: crumb('project.tabs.dataDiagnosis'),
                    children: [
                      { index: true, element: <DdOverview /> },
                      ...detailRoutes('inventories', 'dd.nav.inventories', <DdList kind="inventories" />, 'ddInventory', ':docId', <DdEditor kind="inventories" />, 'dd.inventory'),
                      ...detailRoutes('reports', 'dd.nav.reports', <DdList kind="reports" />, 'ddReport', ':docId', <DdEditor kind="reports" />, 'dd.report'),
                      ...detailRoutes('plans', 'dd.nav.plans', <DdList kind="plans" />, 'ddPlan', ':docId', <DdEditor kind="plans" />, 'dd.plan'),
                    ],
                  },
                  // Kanban (qualquer tipo de projeto)
                  { path: 'kanban', element: <Kanban />, handle: crumb('project.tabs.kanban') },
                  {
                    path: 'report',
                    handle: crumb('project.tabs.report'),
                    element: <ReportSwitch />,
                  },
                ],
              },
            ],
          },
          // Gestão de projetos: quadros próprios (criar: Standard/Master; participar: qualquer plano)
          {
            path: 'pm',
            handle: crumb('nav.pm'),
            children: [
              { index: true, element: <PmList /> },
              {
                id: 'pmBoard',
                path: ':boardId',
                element: <PmLayout />,
                handle: crumb('pm.board'),
                children: [
                  { index: true, element: <PmBoardPage /> },
                  {
                    path: 'poker',
                    handle: crumb('pm.nav.poker'),
                    children: [
                      { index: true, element: <PmPoker /> },
                      { id: 'pmPoker', path: ':sessionId', element: <PmPokerRoom />, handle: crumb('pm.poker.session') },
                    ],
                  },
                  { path: 'settings', element: <PmSettings />, handle: crumb('pm.nav.settings') },
                ],
              },
            ],
          },
          {
            element: <RequireAdmin />,
            children: [
              {
                path: 'admin',
                element: <AdminLayout />,
                handle: crumb('nav.admin'),
                children: [
                  { index: true, element: <AdminSummary /> },
                  { path: 'users', element: <AdminUsers />, handle: crumb('admin.users') },
                  { path: 'messages', element: <AdminMessages />, handle: crumb('admin.messages') },
                  { path: 'logs', element: <AdminLogs />, handle: crumb('admin.logs') },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
];

function ReportSwitch() {
  const { project } = useProject();
  return project.type === 'software' ? <SaReport /> : <DmReport />;
}

export const router = createBrowserRouter(routes);
