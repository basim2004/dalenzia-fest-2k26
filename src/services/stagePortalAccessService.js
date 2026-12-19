/**
 * DALENZIA FEST 2K26 – SECURE DIRECT STAGE CONTROLLER PORTAL ACCESS
 *
 * Allows already-authenticated Main Admin and Convener sessions to open a
 * specific Stage Controller Portal (FAJR / STG-01 or UFUQ / STG-02) directly
 * without re-authenticating, using a short-lived single-use handoff token
 * isolated per browser tab.
 *
 * Public users visiting #stage directly still require standard Stage Controller
 * authentication; Stage Controller Portals are never made publicly accessible.
 */

import { festivalStore } from '../admin/data/festivalStore.js';

export const STAGE_DIRECT_HANDOFF_KEY = 'dalenzia_stage_direct_handoff';
export const STAGE_DIRECT_SESSION_KEY = 'dalanzia_stage_direct_session';

const HANDOFF_TTL_MS = 30 * 1000;
const AUTHORIZED_ROLES = new Set(['MAIN_ADMIN', 'ADMIN', 'SUPER_ADMIN', 'DEVELOPER', 'CONVENER']);

function normalizeRole(role) {
  return String(role || '').trim().toUpperCase();
}

function hasActiveAuthorizedPortalSession(actorSession, portalRole) {
  const explicitRole = normalizeRole(actorSession?.role || actorSession?.roleKey || portalRole);
  if (AUTHORIZED_ROLES.has(explicitRole)) {
    // Also verify there is an actual active Admin or Convener session in sessionStorage when in browser
    if (typeof window !== 'undefined') {
      const adminRaw = sessionStorage.getItem('dalenzia_admin_session');
      const convenerRaw = sessionStorage.getItem('dalenzia_convener_session');
      if (
        (adminRaw && adminRaw !== 'logged_out') ||
        (convenerRaw && convenerRaw !== 'logged_out') ||
        Boolean(actorSession && (actorSession.id || actorSession.uid || actorSession.user || actorSession.name))
      ) {
        return {
          authorized: true,
          role: explicitRole,
          name:
            actorSession?.name ||
            actorSession?.user ||
            (explicitRole === 'CONVENER' ? 'Festival Convener' : 'Main Admin')
        };
      }
    } else if (actorSession) {
      return {
        authorized: true,
        role: explicitRole,
        name: actorSession.name || actorSession.user || explicitRole
      };
    }
  }
  return { authorized: false, role: '', name: '' };
}

function generateNonce() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `handoff_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Issues a single-use, 30-second handoff token for Admin/Convener to open
 * a specific stage's Stage Controller Portal directly in a new tab.
 */
export function issueAuthorizedStagePortalHandoff({
  stageId,
  controllerId = '',
  stageName = '',
  controllerName = '',
  loginUsername = '',
  actorSession = null,
  portalRole = ''
}) {
  const authCheck = hasActiveAuthorizedPortalSession(actorSession, portalRole);
  if (!authCheck.authorized) {
    throw new Error('Unauthorized: Only authenticated Admin or Convener sessions can launch a Stage Controller Portal directly.');
  }

  const cleanStageId = String(stageId || '').trim();
  if (!cleanStageId) {
    throw new Error('Cannot launch Stage Controller Portal: missing assigned stage ID.');
  }

  const nonce = generateNonce();
  const payload = {
    nonce,
    stageId: cleanStageId,
    controllerId: String(controllerId || '').trim(),
    stageName: String(stageName || '').trim(),
    controllerName: String(controllerName || '').trim(),
    loginUsername: String(loginUsername || '').trim(),
    authorizedByRole: authCheck.role,
    authorizedByName: authCheck.name,
    issuedAt: Date.now()
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(STAGE_DIRECT_HANDOFF_KEY, JSON.stringify(payload));
  }

  try {
    festivalStore.addAuditLog(
      'STAGE_PORTAL_DIRECT_ACCESS',
      `${authCheck.name} (${authCheck.role}) opened Stage Controller Portal directly for ${stageName || cleanStageId}`,
      authCheck.name
    );
  } catch {
    // Non-blocking audit log
  }

  return {
    nonce,
    url: `#stage?handoff=${encodeURIComponent(nonce)}`
  };
}

/**
 * Extracts and consumes a single-use direct-access handoff token from the URL hash.
 * Returns a strictly stage-scoped Stage Controller session if valid, or null otherwise.
 */
export function consumeAuthorizedStagePortalHandoff(hashString = '') {
  if (typeof window === 'undefined') return null;

  const rawHash = String(hashString || window.location.hash || '');
  const qIdx = rawHash.indexOf('?');
  if (qIdx < 0) return null;

  const params = new URLSearchParams(rawHash.slice(qIdx + 1));
  const nonce = params.get('handoff');
  if (!nonce) return null;

  // Handle React StrictMode / double-mount: if this tab already consumed this exact nonce, reuse it
  try {
    const existingTabRaw = sessionStorage.getItem(STAGE_DIRECT_SESSION_KEY);
    if (existingTabRaw) {
      const existingTab = JSON.parse(existingTabRaw);
      if (existingTab && existingTab.handoffNonce === nonce && existingTab.stageId) {
        return existingTab;
      }
    }
  } catch {
    // Ignore
  }

  let stored = null;
  try {
    const raw = localStorage.getItem(STAGE_DIRECT_HANDOFF_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch {
    stored = null;
  }

  if (!stored || stored.nonce !== nonce) return null;
  if (!AUTHORIZED_ROLES.has(normalizeRole(stored.authorizedByRole))) return null;
  if (!stored.issuedAt || Date.now() - Number(stored.issuedAt) > HANDOFF_TTL_MS) {
    localStorage.removeItem(STAGE_DIRECT_HANDOFF_KEY);
    return null;
  }
  if (!stored.stageId) return null;

  // Consume once validated
  localStorage.removeItem(STAGE_DIRECT_HANDOFF_KEY);

  const controllers = festivalStore.getStageControllers() || [];
  const matchedCtrl =
    controllers.find((c) => stored.controllerId && c.id === stored.controllerId) ||
    controllers.find((c) => c.stageId === stored.stageId) ||
    null;

  const stageProfile = festivalStore.getStageControllerProfile(stored.stageId) || {};
  const stages = festivalStore.getProgrammeStages() || [];
  const matchedStage = stages.find((s) => s.id === stored.stageId) || null;

  const session = {
    id: matchedCtrl?.id || stored.controllerId || `SC-${stored.stageId}`,
    stageId: stored.stageId,
    stageNumber: matchedStage?.stageNumber || matchedCtrl?.stageNumber || (stored.stageId === 'STG-01' ? '01' : '02'),
    stageName: matchedStage?.name || matchedCtrl?.stageName || stageProfile?.stageName || stored.stageName || stored.stageId,
    name: matchedCtrl?.name || stageProfile?.controllerName || stored.controllerName || 'Stage Controller',
    controllerName: matchedCtrl?.name || stageProfile?.controllerName || stored.controllerName || 'Stage Controller',
    loginUsername: matchedCtrl?.loginUsername || stored.loginUsername || `${stored.stageId.toLowerCase()}@stagecontroller`,
    email: matchedCtrl?.email || '',
    phone: matchedCtrl?.phone || '',
    role: 'STAGE_CONTROLLER',
    status: matchedCtrl?.status || 'Active',
    isDirectAccess: true,
    handoffNonce: nonce,
    directAccessBy: {
      role: stored.authorizedByRole,
      name: stored.authorizedByName
    },
    token: `direct_stage_${stored.stageId}_${Date.now()}`,
    loginTime: new Date().toLocaleTimeString()
  };

  try {
    sessionStorage.setItem(STAGE_DIRECT_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues
  }

  // Clean the one-time handoff query parameter from the URL
  try {
    window.history.replaceState(null, '', '#stage');
  } catch {
    // Ignore history API issues
  }

  return session;
}
