import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import {
  getRequesterClubId,
  submitBorrowingRequest,
  todayISO,
  type BorrowRequestPayload,
  type BorrowSubmission,
} from '../services/borrowing';
import { fetchAllResources } from '../services/resources';
import {
  INITIAL_ACCESS_REQUESTS,
  INITIAL_CLUBS,
  INITIAL_EVENTS,
  INITIAL_REQUESTS,
  INITIAL_RESOURCES,
  REFERENCE_TODAY,
} from '../data/seedData';
import type {
  AppView,
  BorrowRequest,
  Club,
  ClubAccessRequest,
  ClubEvent,
  CurrentUser,
  Resource,
  ResourceAvailability,
  ResourceCategory,
} from '../types/eventpool';
import { setUnauthorizedHandler } from '../services/api';
import { describeAuthError, restoreSession, signIn, signOut, type AuthFailureCode } from '../services/auth';
import { checkViewAccess, homeViewFor } from './viewAccess';
import { clearUserScopedCollections, replaceLiveCollections } from './dataState';
import { isRequestPickupOverdue } from './requestOverdue';
export {
  getOverdueDays,
  isRequestOverdue,
  isRequestPickupOverdue,
} from './requestOverdue';

const MODE_STORAGE_KEY = 'eventpool_data_mode_v1';
const DEMO_STORAGE_KEY = 'eventpool_demo_state_v1';
export type AppDataMode = 'live' | 'demo';

interface PersistedState {
  clubs: Club[];
  events: ClubEvent[];
  resources: Resource[];
  requests: BorrowRequest[];
  accessRequests: ClubAccessRequest[];
}

function readDataMode(): AppDataMode {
  try {
    return localStorage.getItem(MODE_STORAGE_KEY) === 'demo' ? 'demo' : 'live';
  } catch {
    return 'live';
  }
}

function createEmptyState(): PersistedState {
  return {
    clubs: [],
    events: [],
    resources: [],
    requests: [],
    accessRequests: [],
  };
}

function loadDemoState(): PersistedState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (
        parsed &&
        Array.isArray(parsed.clubs) &&
        Array.isArray(parsed.resources) &&
        Array.isArray(parsed.events) &&
        Array.isArray(parsed.requests) &&
        Array.isArray(parsed.accessRequests)
      ) {
        const seedClubMap = new Map(INITIAL_CLUBS.map((c) => [c.id, c]));
        // currentUser is intentionally not restored from storage: identity comes only from the verified backend profile.
        return {
          clubs: parsed.clubs.map((club) => {
            const seed = seedClubMap.get(club.id);
            if (!seed) return club;
            return {
              ...club,
              logoUrl: 'logoUrl' in club ? club.logoUrl : seed.logoUrl,
            };
          }),
          events: parsed.events,
          resources: parsed.resources,
          requests: parsed.requests,
          accessRequests: parsed.accessRequests,
        };
      }
    }
  } catch {
    // Fallback to seed data
  }
  return {
    clubs: [...INITIAL_CLUBS],
    events: [...INITIAL_EVENTS],
    resources: [...INITIAL_RESOURCES],
    requests: [...INITIAL_REQUESTS],
    accessRequests: [...INITIAL_ACCESS_REQUESTS],
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image.'));
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

export function getResourceAvailability(
  resource: Resource,
  club?: Club
): ResourceAvailability {
  if (club && club.status === 'Inactive') return 'Unavailable';
  if (resource.manualUnavailable || resource.archived) return 'Unavailable';
  if (resource.availableUnits > 0) return 'Available';
  if (resource.reservedUnits > 0) return 'Reserved';
  if (resource.borrowedUnits > 0) return 'Borrowed';
  return 'Unavailable';
}

interface CreateClubInput {
  name: string;
  acronym: string;
  categoryFocus: string;
  description: string;
  storageLocation: string;
  contactEmail: string;
  picPhone: string;
  representativeName: string;
  representativeEmail: string;
  password: string;
}

interface UpdateClubInput {
  name: string;
  acronym: string;
  categoryFocus: string;
  description: string;
  storageLocation: string;
  contactEmail: string;
  picPhone: string;
  representativeName: string;
  representativeEmail: string;
  logoUrl?: string;
  logoFile?: File | null;
}

interface UpdateOwnClubProfileInput {
  name: string;
  description: string;
  contactEmail: string;
  picPhone: string;
  storageLocation: string;
  logoUrl?: string;
  logoFile?: File | null;
}

interface CreateEventInput {
  clubId: string;
  name: string;
  date: string;
  purpose: string;
  description?: string;
}

interface AddResourceInput {
  clubId: string;
  name: string;
  category: ResourceCategory;
  condition: 'Excellent' | 'Good' | 'Fair';
  location: string;
  totalUnits: number;
  description: string;
  remarks: string;
  estimatedUnitCostRM?: number;
  estimatedUnitWeightKg?: number;
  imageUrl: string;
}

interface LoginResult {
  ok: boolean;
  error?: string;
  code?: AuthFailureCode;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  code?: string;
  blocked?: boolean;
}

interface AppContextValue {
  clubs: Club[];
  events: ClubEvent[];
  resources: Resource[];
  requests: BorrowRequest[];
  accessRequests: ClubAccessRequest[];
  currentUser: CurrentUser | null;
  currentView: AppView;
  selectedClubId: string | null;
  selectedResourceId: string | null;
  selectedRequestId: string | null;
  marketplaceSearch: string;
  toastMessage: string | null;
  /** False until the stored session (if any) has been checked against the backend. */
  authReady: boolean;
  dataMode: AppDataMode;
  liveDataAvailable: boolean | null;
  setDataMode: (mode: AppDataMode) => void;
  setDemoAccount: (clubId: string) => void;
  clubLoading: boolean;
  /** Remember resources/clubs fetched from the API so detail pages can look them up by id. Not persisted. */
  cacheRemoteData: (data: { resources?: Resource[]; clubs?: Club[] }) => void;
  refreshBackendData: () => Promise<boolean>;
  refreshAccessRequests: () => Promise<boolean>;
  setMarketplaceSearch: (value: string) => void;
  showToast: (msg: string) => void;
  navigate: (
    view: AppView,
    options?: {
      clubId?: string;
      resourceId?: string;
      requestId?: string;
      search?: string;
    }
  ) => void;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => void;
  // Admin club management
  createClubAccount: (input: CreateClubInput) => { ok: boolean; error?: string; club?: Club };
  updateClubDetails: (clubId: string, input: UpdateClubInput) => Promise<{ ok: boolean; error?: string }>;
  updateOwnClubProfile: (clubId: string, input: UpdateOwnClubProfileInput) => Promise<{ ok: boolean; error?: string }>;
  deactivateClub: (clubId: string) => void;
  reactivateClub: (clubId: string) => void;
  processAccessRequest: (
    id: string,
    action: 'approve' | 'decline'
  ) => Promise<void>;
  // Events
  createEvent: (input: CreateEventInput) => ClubEvent;
  updateEvent: (eventId: string, input: Omit<CreateEventInput, 'clubId'>) => void;
  deleteEvent: (eventId: string) => { ok: boolean; error?: string };
  // Public access request
  submitClubAccessRequest: (input: {
    clubName: string;
    representativeName: string;
    email: string;
  }) => Promise<void>;
  // Borrowing & inventory lifecycle
  submitBorrowRequest: (payload: BorrowRequestPayload) => Promise<BorrowSubmission>;
  approveBorrowRequest: (requestId: string) => Promise<ActionResult>;
  rejectBorrowRequest: (requestId: string, reason?: string) => Promise<ActionResult>;
  cancelBorrowRequest: (requestId: string, reason?: string) => Promise<ActionResult>;
  markPickedUp: (requestId: string) => Promise<ActionResult>;
  markReturned: (requestId: string) => Promise<ActionResult>;
  confirmReturnVerification: (
    requestId: string,
    counts: { reusable: number; damaged: number; missing: number }
  ) => Promise<ActionResult>;
  addResource: (input: AddResourceInput) => Promise<{ ok: boolean; error?: string; resource?: Resource }>;
  editResourceQuantity: (resourceId: string, newTotal: number) => Promise<ActionResult>;
  updateResource: (resourceId: string, input: Partial<AddResourceInput>) => Promise<ActionResult>;
  uploadResourceImage: (resourceId: string, file: File) => Promise<ActionResult>;
  toggleResourceAvailability: (resourceId: string) => Promise<ActionResult>;
  archiveResource: (resourceId: string) => Promise<ActionResult>;
  resetDemoData: () => Promise<void>;
  getClubById: (id?: string | null) => Club | undefined;
  fetchClubById: (clubId: string) => Promise<Club | undefined>;
  getResourceById: (id?: string | null) => Resource | undefined;
  getRequestById: (id?: string | null) => BorrowRequest | undefined;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function mapApiClub(c: any): Club {
  return {
    id: c.clubId,
    name: c.clubName,
    acronym:
      c.acronym || c.clubName.split(' ').map((w: string) => w[0]).join('').slice(0, 6).toUpperCase(),
    categoryFocus: c.categoryFocus || 'Student Activity',
    description: c.description || '',
    storageLocation: c.storageLocation || 'UM Campus',
    contactEmail: c.contactEmail || '',
    picPhone: c.picContactNum || '',
    representativeName: c.representativeName || `${c.clubName} Rep`,
    representativeEmail: c.contactEmail || '',
    password: '',
    status: c.isActive === false ? 'Inactive' : 'Active',
    logoUrl: c.logoUrl || c.logoURL || undefined,
    createdAt: c.createdAt || new Date().toISOString(),
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dataMode, setDataModeState] = useState<AppDataMode>(readDataMode);
  const [state, setState] = useState<PersistedState>(() =>
    dataMode === 'demo' ? loadDemoState() : createEmptyState()
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const dataModeRef = useRef(dataMode);
  dataModeRef.current = dataMode;
  const refreshInFlightRef = useRef<Promise<boolean> | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [marketplaceSearch, setMarketplaceSearch] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const [authReady, setAuthReady] = useState(false);
  const [liveDataAvailable, setLiveDataAvailable] = useState<boolean | null>(null);
  const [clubLoading, setClubLoading] = useState(false);
  const [remoteResources, setRemoteResources] = useState<Resource[]>([]);
  const [remoteClubs, setRemoteClubs] = useState<Club[]>([]);

  const cacheRemoteData: AppContextValue['cacheRemoteData'] = useCallback((data) => {
    if (dataModeRef.current !== 'live') return;
    const merge = <T extends { id: string }>(prev: T[], incoming: T[]) => {
      const byId = new Map(prev.map((x) => [x.id, x]));
      incoming.forEach((x) => byId.set(x.id, x));
      return Array.from(byId.values());
    };
    if (data.resources?.length) setRemoteResources((prev) => merge(prev, data.resources!));
    if (data.clubs?.length) setRemoteClubs((prev) => merge(prev, data.clubs!));
  }, []);

  useEffect(() => {
    if (dataMode !== 'demo') return;
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [dataMode, state]);

  // Live snapshots replace all server-owned collections, including empty responses.
  const refreshBackendData = useCallback(async () => {
    if (dataMode === 'demo') return true;
    if (refreshInFlightRef.current) return refreshInFlightRef.current;

    const refresh = (async () => {
      try {
        const health = await api.health();
        if (dataModeRef.current !== 'live') return false;
        if (!health.success) {
          setLiveDataAvailable(false);
          return false;
        }

        const [clubsRes, liveResources] = await Promise.all([
          api.clubs.getAll(),
          fetchAllResources(),
        ]);
        if (dataModeRef.current !== 'live') return false;

        if (!clubsRes.success || !Array.isArray(clubsRes.data)) {
          setLiveDataAvailable(false);
          return false;
        }

        const liveClubs = clubsRes.data.map(mapApiClub);
        let liveEvents: ClubEvent[] = [];
        let liveRequests: BorrowRequest[] = [];

        if (currentUserRef.current) {
          const [eventsRes, borrowingRes] = await Promise.all([
            api.events.getAll(),
            api.borrowing.getAll({ limit: 100 }),
          ]);
          if (
            !eventsRes.success ||
            !Array.isArray(eventsRes.data) ||
            !borrowingRes.success
          ) {
            setLiveDataAvailable(false);
            return false;
          }

          liveEvents = eventsRes.data.map((event: any) => ({
            id: event.eventId,
            clubId: event.clubId,
            name: event.eventName,
            date: event.eventDate,
            purpose: event.purpose,
            description: event.description,
            createdAt: event.createdAt,
          }));
          const borrowingData = borrowingRes.data as any;
          const liveRequestsRaw =
            borrowingData?.requests ?? borrowingData?.items ?? borrowingData;
          if (!Array.isArray(liveRequestsRaw)) {
            setLiveDataAvailable(false);
            return false;
          }

          liveRequests = liveRequestsRaw.map((request: any) => {
            const event = liveEvents.find((item) => item.id === request.eventId);
            return {
              id: request.requestId || request.id,
              resourceId: request.resourceId,
              ownerClubId: request.ownerClubId,
              borrowerClubId: getRequesterClubId(request) || '',
              eventId: request.eventId,
              eventName: event?.name || request.eventName || 'Club Event',
              requestedQuantity: request.quantity ?? request.requestedQuantity ?? 1,
              purpose: request.purpose || '',
              wouldOtherwisePurchase: Boolean(
                request.wouldHavePurchased ?? request.wouldOtherwisePurchase
              ),
              remarks: request.remarks || '',
              pickupDate: request.pickupDate,
              expectedReturnDate: request.expectedReturnDate,
              status: request.status,
              createdAt: request.createdAt,
              updatedAt: request.updatedAt || request.createdAt,
              returnedDate: request.actualReturnDate || request.returnedDate,
              cancellationReason: request.cancellationReason,
              cancelledAt: request.cancelledAt,
              cancelledByClubId: request.cancelledByClubId,
              cancelledByUid: request.cancelledByUid,
              cancelledByEmail: request.cancelledByEmail,
              cancelledByRole: request.cancelledByRole,
              verification:
                request.usableQuantity !== undefined || request.verification
                  ? {
                      reusable: request.usableQuantity ?? request.verification?.reusable ?? 0,
                      damaged: request.damagedQuantity ?? request.verification?.damaged ?? 0,
                      missing: request.missingQuantity ?? request.verification?.missing ?? 0,
                      verifiedAt: request.updatedAt || request.createdAt || '',
                    }
                  : undefined,
              rejectionReason: request.rejectionRemarks || request.rejectionReason,
            };
          });
        }

        const liveState = {
          clubs: liveClubs,
          resources: liveResources,
          events: liveEvents,
          requests: liveRequests,
        };
        setState((previous) => replaceLiveCollections(previous, liveState));
        setRemoteClubs(liveClubs);
        setRemoteResources(liveResources);
        setLiveDataAvailable(true);
        return true;
      } catch {
        if (dataModeRef.current === 'live') setLiveDataAvailable(false);
        return false;
      }
    })();

    refreshInFlightRef.current = refresh;
    try {
      return await refresh;
    } finally {
      if (refreshInFlightRef.current === refresh) {
        refreshInFlightRef.current = null;
      }
    }
  }, [dataMode]);

  const refreshAccessRequests: AppContextValue['refreshAccessRequests'] =
    useCallback(async () => {
      if (dataModeRef.current === 'demo') return true;
      const response = await api.admin.getAccessRequests();
      if (!response.success || !Array.isArray(response.data)) return false;
      setState((previous) => ({
        ...previous,
        accessRequests: response.data!,
      }));
      return true;
    }, []);

  // P0 (BUG-005): Fetch GET /api/clubs/:clubId, cache in remoteClubs & state, never fall back to a fixture club
  const fetchClubById = useCallback(async (clubId: string): Promise<Club | undefined> => {
    if (!clubId) return undefined;
    if (dataMode === 'demo') {
      return stateRef.current.clubs.find((club) => club.id === clubId);
    }
    setClubLoading(true);
    try {
      const res = await api.clubs.getById(clubId);
      if (dataModeRef.current === 'live' && res.success && res.data) {
        const club = mapApiClub(res.data);
        setRemoteClubs((prev) => [club, ...prev.filter((x) => x.id !== club.id)]);
        setState((prev) => ({
          ...prev,
          clubs: [club, ...prev.clubs.filter((x) => x.id !== club.id)],
        }));
        return club;
      }
    } catch {
      // Do not substitute a fixture club
    } finally {
      setClubLoading(false);
    }
    return undefined;
  }, [dataMode]);

  const setDataMode = (mode: AppDataMode) => {
    if (mode === dataMode) return;
    const nextState = mode === 'demo' ? loadDemoState() : createEmptyState();
    dataModeRef.current = mode;
    setDataModeState(mode);
    setState(nextState);
    setCurrentView('home');
    setSelectedClubId(null);
    setSelectedResourceId(null);
    setSelectedRequestId(null);
    setLiveDataAvailable(null);
    setRemoteClubs([]);
    setRemoteResources([]);
    signOut();
    if (mode === 'demo') {
      const demoClub = nextState.clubs.find((club) => club.id === 'club-ptum')
        || INITIAL_CLUBS.find((club) => club.id === 'club-ptum')
        || INITIAL_CLUBS[0];
      setCurrentUser(
        demoClub
          ? {
              role: 'club_rep',
              name: demoClub.representativeName,
              email: demoClub.representativeEmail,
              clubId: demoClub.id,
            }
          : null
      );
      setAuthReady(true);
    } else {
      setCurrentUser(null);
      setAuthReady(false);
    }
    if (mode === 'demo') {
      showToast('Demo mode enabled with a sample club account. Changes stay in this browser.');
    } else {
      showToast('Live mode enabled. Loading data from EventPool.');
    }
  };

  const setDemoAccount = (clubId: string) => {
    if (dataMode !== 'demo') return;
    const club = stateRef.current.clubs.find((item) => item.id === clubId);
    if (!club || club.status !== 'Active') return;
    setCurrentUser({
      role: 'club_rep',
      name: club.representativeName,
      email: club.representativeEmail,
      clubId: club.id,
    });
    showToast(`Demo account switched to ${club.acronym}.`);
  };

  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, dataMode);
    } catch {
      // Mode still works for this session if storage is unavailable.
    }
    if (dataMode === 'live') {
      setState(createEmptyState());
      setRemoteClubs([]);
      setRemoteResources([]);
      void refreshBackendData();
    }
  }, [dataMode, refreshBackendData]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Restore the session from a stored token by asking the backend who it belongs to.
  useEffect(() => {
    let cancelled = false;
    if (dataMode === 'demo') {
      signOut();
      const demoClub = stateRef.current.clubs.find((club) => club.id === 'club-ptum')
        || INITIAL_CLUBS.find((club) => club.id === 'club-ptum')
        || INITIAL_CLUBS[0];
      setCurrentUser(
        demoClub
          ? {
              role: 'club_rep',
              name: demoClub.representativeName,
              email: demoClub.representativeEmail,
              clubId: demoClub.id,
            }
          : null
      );
      setAuthReady(true);
      return () => {
        cancelled = true;
      };
    }

    restoreSession().then(async (user) => {
      if (cancelled) return;
      if (user) {
        setCurrentUser(user);
        if (user.clubId) {
          await fetchClubById(user.clubId);
        }
      }
      if (!cancelled) setAuthReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [dataMode, fetchClubById]);

  useEffect(() => {
    if (currentUser?.clubId) {
      fetchClubById(currentUser.clubId);
    }
  }, [currentUser?.clubId, fetchClubById]);

  useEffect(() => {
    if (dataMode === 'live' && currentUser) {
      void refreshBackendData();
    }
  }, [dataMode, currentUser, refreshBackendData]);

  useEffect(() => {
    if (dataMode !== 'live' || !authReady) return;

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshBackendData();
      }
    };

    const intervalId = window.setInterval(refreshWhenVisible, 5000);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [authReady, dataMode, refreshBackendData]);

  // Any API call rejected as expired/disabled signs the user out.
  useEffect(() => {
    setUnauthorizedHandler((reason) => {
      if (dataModeRef.current === 'live') {
        setState((previous) => clearUserScopedCollections(previous));
      }
      setCurrentUser(null);
      setCurrentView('home');
      setToastMessage(
        reason === 'disabled'
          ? 'Your account has been disabled. Contact UM Admin.'
          : 'Your session has expired. Please log in again.'
      );
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const showToast = (msg: string) => setToastMessage(msg);

  const navigate: AppContextValue['navigate'] = (view, options) => {
    if (checkViewAccess(view, currentUser) === 'login_required') {
      setCurrentView('home');
      showToast('Please log in to continue.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (options?.clubId !== undefined) setSelectedClubId(options.clubId);
    if (options?.resourceId !== undefined) setSelectedResourceId(options.resourceId);
    if (options?.requestId !== undefined) setSelectedRequestId(options.requestId);
    if (options?.search !== undefined) setMarketplaceSearch(options.search);
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const login: AppContextValue['login'] = async (email, password) => {
    try {
      const user = await signIn(email, password);
      if (dataMode === 'demo') {
        dataModeRef.current = 'live';
        setDataModeState('live');
        setState(createEmptyState());
        setRemoteClubs([]);
        setRemoteResources([]);
        setLiveDataAvailable(null);
        setAuthReady(false);
      }
      setCurrentUser(user);
      if (user.clubId && dataMode !== 'demo') {
        await fetchClubById(user.clubId);
      }
      setCurrentView(homeViewFor(user));
      showToast(`Signed in as ${user.name}.`);
      return { ok: true };
    } catch (err) {
      const failure = describeAuthError(err);
      return { ok: false, code: failure.code, error: failure.message };
    }
  };

  const logout = () => {
    signOut();
    if (dataModeRef.current === 'live') {
      setState((previous) => clearUserScopedCollections(previous));
    }
    setCurrentUser(null);
    setCurrentView('home');
    showToast('Signed out of EventPool.');
  };

  const createClubAccount: AppContextValue['createClubAccount'] = (input) => {
    const cleanEmail = input.representativeEmail.trim().toLowerCase();
    const duplicate = state.clubs.some(
      (c) => c.representativeEmail.toLowerCase() === cleanEmail
    );
    if (duplicate) {
      return {
        ok: false,
        error: 'A club account with this UM representative email already exists.',
      };
    }

    const newClub: Club = {
      id: `club-${Date.now()}`,
      name: input.name.trim(),
      acronym: input.acronym.trim(),
      categoryFocus: input.categoryFocus.trim() || 'Student Organization',
      description: input.description.trim(),
      storageLocation: input.storageLocation.trim(),
      contactEmail: (input.contactEmail || input.representativeEmail).trim(),
      picPhone: input.picPhone.trim() || '+60 12-000 0000',
      representativeName: input.representativeName.trim(),
      representativeEmail: input.representativeEmail.trim(),
      password: input.password || 'password123',
      status: 'Active',
      createdAt: REFERENCE_TODAY,
    };

    setState((prev) => ({
      ...prev,
      clubs: [newClub, ...prev.clubs],
    }));
    showToast(`Club account "${newClub.acronym}" created and activated.`);
    return { ok: true, club: newClub };
  };

  const updateClubDetails: AppContextValue['updateClubDetails'] = async (clubId, input) => {
    let logoUrl = input.logoUrl;
    if (dataModeRef.current === 'live') {
      if (input.logoFile) {
        const logoResponse = await api.clubs.uploadLogo(clubId, input.logoFile);
        if (!logoResponse.success || !logoResponse.data?.logoUrl) {
          return {
            ok: false,
            error: logoResponse.message || 'Could not upload the club logo.',
          };
        }
        logoUrl = logoResponse.data.logoUrl;
      } else if (input.logoUrl === '') {
        const logoResponse = await api.clubs.deleteLogo(clubId);
        if (!logoResponse.success) {
          return {
            ok: false,
            error: logoResponse.message || 'Could not remove the club logo.',
          };
        }
        logoUrl = '';
      }

      const response = await api.clubs.update(clubId, {
        clubName: input.name.trim(),
        acronym: input.acronym.trim(),
        categoryFocus: input.categoryFocus.trim(),
        description: input.description.trim(),
        storageLocation: input.storageLocation.trim(),
        contactEmail: input.contactEmail.trim(),
        picContactNum: input.picPhone.trim(),
        representativeName: input.representativeName.trim(),
        representativeEmail: input.representativeEmail.trim(),
      });
      if (!response.success) {
        return {
          ok: false,
          error: response.message || 'Could not save the club details.',
        };
      }
    }

    setState((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) =>
        c.id === clubId
          ? {
              ...c,
              name: input.name.trim(),
              acronym: input.acronym.trim(),
              categoryFocus: input.categoryFocus.trim(),
              description: input.description.trim(),
              storageLocation: input.storageLocation.trim(),
              contactEmail: input.contactEmail.trim(),
              picPhone: input.picPhone.trim(),
              representativeName: input.representativeName.trim(),
              representativeEmail: input.representativeEmail.trim(),
              ...(logoUrl !== undefined
                ? { logoUrl }
                : {}),
            }
          : c
      ),
    }));
    showToast('Club details updated.');
    return { ok: true };
  };

  const updateOwnClubProfile: AppContextValue['updateOwnClubProfile'] = async (
    clubId,
    input
  ) => {
    if (
      currentUser?.role !== 'club_rep' ||
      currentUser.clubId !== clubId
    ) {
      return {
        ok: false,
        error: 'Only this club’s authorized representative can update its profile.',
      };
    }

    let logoUrl = input.logoUrl;
    if (dataModeRef.current === 'live') {
      if (input.logoFile) {
        const logoResponse = await api.clubs.uploadLogo(clubId, input.logoFile);
        if (!logoResponse.success || !logoResponse.data?.logoUrl) {
          return {
            ok: false,
            error: logoResponse.message || 'Could not upload the club logo.',
          };
        }
        logoUrl = logoResponse.data.logoUrl;
      } else if (input.logoUrl === '') {
        const logoResponse = await api.clubs.deleteLogo(clubId);
        if (!logoResponse.success) {
          return {
            ok: false,
            error: logoResponse.message || 'Could not remove the club logo.',
          };
        }
        logoUrl = '';
      }

      const response = await api.clubs.update(clubId, {
        clubName: input.name.trim(),
        description: input.description.trim(),
        contactEmail: input.contactEmail.trim(),
        picContactNum: input.picPhone.trim(),
        storageLocation: input.storageLocation.trim(),
      });
      if (!response.success) {
        return {
          ok: false,
          error: response.message || 'Could not save the club profile.',
        };
      }
    }

    setState((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) =>
        c.id === clubId
          ? {
              ...c,
              name: input.name.trim(),
              description: input.description.trim(),
              contactEmail: input.contactEmail.trim(),
              picPhone: input.picPhone.trim(),
              storageLocation: input.storageLocation.trim(),
              ...(logoUrl !== undefined
                ? { logoUrl }
                : {}),
            }
          : c
      ),
    }));
    showToast('Club profile saved.');
    return { ok: true };
  };

  const deactivateClub: AppContextValue['deactivateClub'] = (clubId) => {
    const club = state.clubs.find((c) => c.id === clubId);
    setState((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) =>
        c.id === clubId ? { ...c, status: 'Inactive' } : c
      ),
    }));
    showToast(`${club?.acronym || 'Club'} has been deactivated and set to Inactive.`);
  };

  const reactivateClub: AppContextValue['reactivateClub'] = (clubId) => {
    const club = state.clubs.find((c) => c.id === clubId);
    setState((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) =>
        c.id === clubId ? { ...c, status: 'Active' } : c
      ),
    }));
    showToast(`${club?.acronym || 'Club'} has been reactivated.`);
  };

  const processAccessRequest: AppContextValue['processAccessRequest'] = async (id, action) => {
    const target = state.accessRequests.find((r) => r.id === id);
    if (!target) return;

    if (dataModeRef.current === 'live') {
      const response = await api.admin.reviewAccessRequest(id, action);
      if (!response.success || !response.data) {
        showToast(response.message || 'Could not process the club access request.');
        return;
      }

      const reviewedRequest = response.data as ClubAccessRequest;
      setState((previous) => ({
        ...previous,
        accessRequests: previous.accessRequests.map((request) =>
          request.id === id ? { ...request, ...reviewedRequest } : request
        ),
        ...(action === 'approve' && response.data.club
          ? {
              clubs: [
                mapApiClub(response.data.club),
                ...previous.clubs.filter(
                  (club) => club.id !== response.data.club.clubId
                ),
              ],
            }
          : {}),
      }));
      if (action === 'approve') {
        void refreshBackendData();
        showToast(
          `Approved ${target.clubName} and created its account. The representative can use Forgot password to set a password.`
        );
      } else {
        showToast(`Declined club access request from ${target.clubName}.`);
      }
      void refreshAccessRequests();
      return;
    }

    if (action === 'decline') {
      setState((prev) => ({
        ...prev,
        accessRequests: prev.accessRequests.map((r) =>
          r.id === id ? { ...r, status: 'Declined' } : r
        ),
      }));
      showToast(`Declined club access request from ${target.clubName}.`);
      return;
    }

    const acronym =
      target.clubName
        .split(' ')
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 8) || target.clubName.slice(0, 8);

    const createdClub: Club = {
      id: `club-${Date.now()}`,
      name: target.clubName,
      acronym,
      categoryFocus: 'Student Organization',
      description: `Verified Universiti Malaya student organization represented by ${target.representativeName}.`,
      storageLocation: 'UM Student Activity Centre',
      contactEmail: target.email,
      picPhone: '+60 12-000 0000',
      representativeName: target.representativeName,
      representativeEmail: target.email,
      password: 'password123',
      status: 'Active',
      createdAt: REFERENCE_TODAY,
    };

    setState((prev) => ({
      ...prev,
      accessRequests: prev.accessRequests.map((r) =>
        r.id === id ? { ...r, status: 'Approved' } : r
      ),
      clubs: [createdClub, ...prev.clubs],
    }));
    showToast(`Approved access request and activated ${target.clubName}.`);
  };

  const createEvent: AppContextValue['createEvent'] = (input) => {
    const newEvt: ClubEvent = {
      id: `evt-${Date.now()}`,
      clubId: input.clubId,
      name: input.name.trim(),
      date: input.date,
      purpose: input.purpose.trim(),
      description: input.description?.trim() || undefined,
      createdAt: REFERENCE_TODAY,
    };
    setState((prev) => ({
      ...prev,
      events: [newEvt, ...prev.events],
    }));
    showToast(`Event "${newEvt.name}" created.`);
    return newEvt;
  };

  const updateEvent: AppContextValue['updateEvent'] = (eventId, input) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === eventId
          ? {
              ...ev,
              name: input.name.trim(),
              date: input.date,
              purpose: input.purpose.trim(),
              description: input.description?.trim() || undefined,
            }
          : ev
      ),
    }));
    showToast('Event updated.');
  };

  const deleteEvent: AppContextValue['deleteEvent'] = (eventId) => {
    const linkedRequest = state.requests.find(
      (r) => r.eventId === eventId && !['returned', 'rejected', 'cancelled'].includes(r.status)
    );
    if (linkedRequest) {
      const resName = state.resources.find((r) => r.id === linkedRequest.resourceId)?.name || 'resource';
      const msg = `Cannot delete event: it is associated with an active borrow request (${resName}).`;
      showToast(msg);
      return { ok: false, error: msg };
    }
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((ev) => ev.id !== eventId),
    }));
    showToast('Event deleted.');
    return { ok: true };
  };

  const submitClubAccessRequest: AppContextValue['submitClubAccessRequest'] = async (input) => {
    if (dataModeRef.current === 'live') {
      const response = await api.accessRequests.submit(input);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Could not submit the club access request.');
      }
      setState((previous) => ({
        ...previous,
        accessRequests: [response.data!, ...previous.accessRequests],
      }));
      return;
    }

    const newReq: ClubAccessRequest = {
      id: `acc-${Date.now()}`,
      clubName: input.clubName.trim(),
      representativeName: input.representativeName.trim(),
      email: input.email.trim(),
      status: 'Pending',
      submittedAt: REFERENCE_TODAY,
    };
    setState((prev) => ({
      ...prev,
      accessRequests: [newReq, ...prev.accessRequests],
    }));
  };

  const submitBorrowRequest: AppContextValue['submitBorrowRequest'] = async (payload) => {
    if (dataMode === 'demo') {
      const resource = state.resources.find((item) => item.id === payload.resourceId);
      if (!resource) throw new Error('Resource not found in demo data.');
      const borrowerClubId = currentUser?.clubId;
      if (!borrowerClubId) throw new Error('Sign in with a club account to submit a request.');
      if (borrowerClubId === resource.clubId) {
        throw new Error('Your club cannot borrow its own resource.');
      }
      if (payload.quantity < 1 || payload.quantity > resource.availableUnits) {
        throw new Error(`Only ${resource.availableUnits} units are available.`);
      }
      const event = state.events.find((item) => item.id === payload.eventId);
      const requestId = `demo-req-${Date.now()}`;
      const now = new Date().toISOString();
      const request: BorrowRequest = {
        id: requestId,
        resourceId: resource.id,
        ownerClubId: resource.clubId,
        borrowerClubId,
        eventId: payload.eventId,
        eventName: event?.name || 'Club Event',
        requestedQuantity: payload.quantity,
        purpose: payload.purpose,
        wouldOtherwisePurchase: payload.wouldHavePurchased,
        remarks: payload.remarks,
        pickupDate: payload.pickupDate,
        expectedReturnDate: payload.expectedReturnDate,
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
      };
      setState((previous) => ({ ...previous, requests: [request, ...previous.requests] }));
      showToast('Demo request created locally. No live data was changed.');
      return { requestId, status: request.status };
    }

    const submission = await submitBorrowingRequest(payload);
    await refreshBackendData();
    return submission;
  };

  // ── P0: Owner & Lifecycle Actions (Strictly API-backed, NO fake local fallbacks) ──

  const approveBorrowRequest: AppContextValue['approveBorrowRequest'] = async (requestId) => {
    if (dataMode === 'demo') {
      const request = state.requests.find((item) => item.id === requestId);
      const resource = request && state.resources.find((item) => item.id === request.resourceId);
      if (!request || !resource) return { ok: false, error: 'Demo request or resource not found.' };
      if (currentUser?.clubId !== request.ownerClubId) {
        return { ok: false, error: 'Only the resource owner can approve this demo request.' };
      }
      if (request.status !== 'Pending' || resource.availableUnits < request.requestedQuantity) {
        return { ok: false, error: 'This demo request cannot be approved with the current stock.' };
      }
      const now = new Date().toISOString();
      setState((previous) => ({
        ...previous,
        requests: previous.requests.map((item) =>
          item.id === requestId ? { ...item, status: 'Approved', updatedAt: now } : item
        ),
        resources: previous.resources.map((item) =>
          item.id === resource.id
            ? {
                ...item,
                availableUnits: item.availableUnits - request.requestedQuantity,
                reservedUnits: item.reservedUnits + request.requestedQuantity,
              }
            : item
        ),
      }));
      showToast('Demo request approved locally.');
      return { ok: true };
    }

    try {
      const res = await api.borrowing.approve(requestId);
      if (!res.success) {
        const code = res.error?.code;
        const errMsg =
          code === 'HTTP_409' || code === 'QUANTITY_CONFLICT' || code === 'INVALID_STATUS_TRANSITION'
            ? res.message || 'Conflict (409): Insufficient stock or request status already changed.'
            : res.message || 'Failed to approve borrowing request.';
        showToast(errMsg);
        await refreshBackendData();
        return { ok: false, error: errMsg, code };
      }

      showToast('Borrowing request approved. Stock has been reserved.');
      await refreshBackendData();
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to approve borrowing request.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg };
    }
  };

  const rejectBorrowRequest: AppContextValue['rejectBorrowRequest'] = async (requestId, reason) => {
    if (dataMode === 'demo') {
      const request = state.requests.find((item) => item.id === requestId);
      if (!request || request.status !== 'Pending') {
        return { ok: false, error: 'This demo request can no longer be rejected.' };
      }
      if (currentUser?.clubId !== request.ownerClubId) {
        return { ok: false, error: 'Only the resource owner can reject this demo request.' };
      }
      setState((previous) => ({
        ...previous,
        requests: previous.requests.map((item) =>
          item.id === requestId
            ? { ...item, status: 'Rejected', rejectionReason: reason, updatedAt: new Date().toISOString() }
            : item
        ),
      }));
      showToast('Demo request rejected locally.');
      return { ok: true };
    }

    try {
      const res = await api.borrowing.reject(requestId, reason);
      if (!res.success) {
        const code = res.error?.code;
        const errMsg =
          code === 'HTTP_409' || code === 'INVALID_STATUS_TRANSITION'
            ? res.message || 'Conflict (409): This request can no longer be rejected.'
            : res.message || 'Failed to reject borrowing request.';
        showToast(errMsg);
        await refreshBackendData();
        return { ok: false, error: errMsg, code };
      }

      showToast('Borrowing request rejected and saved to history.');
      await refreshBackendData();
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to reject borrowing request.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg };
    }
  };

  const cancelBorrowRequest: AppContextValue['cancelBorrowRequest'] = async (requestId, reason) => {
    if (dataMode === 'demo') {
      const request = state.requests.find((item) => item.id === requestId);
      if (!request) {
        return { ok: false, error: 'This demo request could not be found.' };
      }

      const isRequester = currentUser?.clubId === request.borrowerClubId;
      const isOwner = currentUser?.clubId === request.ownerClubId;
      const ownerCanCancel =
        isOwner && request.status === 'Approved' && isRequestPickupOverdue(request);
      const requesterCanCancel =
        isRequester && ['Pending', 'Approved'].includes(request.status);

      if (!ownerCanCancel && !requesterCanCancel) {
        return { ok: false, error: 'This demo request can no longer be cancelled.' };
      }

      const cancellationReason = reason?.trim();
      if (ownerCanCancel && !cancellationReason) {
        return { ok: false, error: 'Provide a reason to cancel an overdue pickup.' };
      }

      const now = new Date().toISOString();
      setState((previous) => ({
        ...previous,
        requests: previous.requests.map((item) =>
          item.id === requestId
            ? {
                ...item,
                status: 'Cancelled',
                cancellationReason:
                  cancellationReason || 'Request cancelled by requester',
                cancelledAt: now,
                cancelledByClubId: currentUser?.clubId,
                cancelledByEmail: currentUser?.email,
                cancelledByRole: ownerCanCancel ? 'owner' : 'requester',
                updatedAt: now,
              }
            : item
        ),
        resources: previous.resources.map((item) =>
          item.id === request.resourceId && request.status === 'Approved'
            ? {
                ...item,
                availableUnits: item.availableUnits + request.requestedQuantity,
                reservedUnits: item.reservedUnits - request.requestedQuantity,
              }
            : item
        ),
      }));
      showToast('Demo request cancelled locally and saved to history.');
      return { ok: true };
    }

    try {
      const res = await api.borrowing.cancel(requestId, reason);
      if (!res.success) {
        const code = res.error?.code;
        const errMsg =
          code === 'HTTP_409' || code === 'INVALID_STATUS_TRANSITION'
            ? res.message || 'Conflict (409): Request status has already changed and cannot be cancelled.'
            : res.message || 'Failed to cancel borrowing request.';
        showToast(errMsg);
        await refreshBackendData();
        return { ok: false, error: errMsg, code };
      }

      showToast('Borrowing request cancelled and saved to history.');
      await refreshBackendData();
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to cancel borrowing request.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg };
    }
  };

  const markPickedUp: AppContextValue['markPickedUp'] = async (requestId) => {
    if (dataMode === 'demo') {
      const request = state.requests.find((item) => item.id === requestId);
      if (!request || request.status !== 'Approved') {
        return { ok: false, error: 'Only an approved demo request can be marked picked up.' };
      }
      if (currentUser?.clubId !== request.ownerClubId) {
        return { ok: false, error: 'Only the resource owner can mark this demo request picked up.' };
      }
      const now = new Date().toISOString();
      setState((previous) => ({
        ...previous,
        requests: previous.requests.map((item) =>
          item.id === requestId ? { ...item, status: 'Borrowed', updatedAt: now } : item
        ),
        resources: previous.resources.map((item) =>
          item.id === request.resourceId
            ? {
                ...item,
                reservedUnits: item.reservedUnits - request.requestedQuantity,
                borrowedUnits: item.borrowedUnits + request.requestedQuantity,
              }
            : item
        ),
      }));
      showToast('Demo pickup recorded locally.');
      return { ok: true };
    }

    try {
      const res = await api.borrowing.markBorrowed(requestId);
      if (!res.success) {
        const code = res.error?.code;
        const errMsg =
          code === 'HTTP_409' || code === 'INVALID_STATUS_TRANSITION'
            ? res.message || 'Conflict (409): Request must be Approved before marking as picked up.'
            : res.message || 'Failed to mark request as picked up.';
        showToast(errMsg);
        await refreshBackendData();
        return { ok: false, error: errMsg, code };
      }

      showToast('Marked as Borrowed (picked up).');
      await refreshBackendData();
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to mark request as picked up.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg };
    }
  };

  const markReturned: AppContextValue['markReturned'] = async (requestId) => {
    if (dataMode === 'demo') {
      const request = state.requests.find((item) => item.id === requestId);
      if (!request || request.status !== 'Borrowed') {
        return { ok: false, error: 'Only a borrowed demo request can be marked returned.' };
      }
      if (currentUser?.clubId !== request.borrowerClubId) {
        return { ok: false, error: 'Only the requesting club can report this demo return.' };
      }
      const now = new Date().toISOString();
      setState((previous) => ({
        ...previous,
        requests: previous.requests.map((item) =>
          item.id === requestId
            ? { ...item, status: 'Return Pending', returnedDate: todayISO(), updatedAt: now }
            : item
        ),
      }));
      showToast('Demo return submitted locally for owner verification.');
      return { ok: true };
    }

    try {
      const res = await api.borrowing.submitReturn(requestId, {
        actualReturnDate: todayISO(),
        remarks: 'Item returned by borrower',
      });
      if (!res.success) {
        const code = res.error?.code;
        const errMsg = res.message || 'Failed to submit return.';
        showToast(errMsg);
        await refreshBackendData();
        return { ok: false, error: errMsg, code };
      }

      showToast('Return submitted. Awaiting owner verification.');
      await refreshBackendData();
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to submit return.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg };
    }
  };

  const confirmReturnVerification: AppContextValue['confirmReturnVerification'] = async (
    requestId,
    counts
  ) => {
    const req = state.requests.find((request) => request.id === requestId);
    if (!req) return { ok: false, error: 'Borrowing request not found.' };

    const quantities = [counts.reusable, counts.damaged, counts.missing];
    if (quantities.some((quantity) => !Number.isInteger(quantity) || quantity < 0)) {
      return { ok: false, error: 'Return quantities must be non-negative whole numbers.' };
    }

    const total = counts.reusable + counts.damaged + counts.missing;
    if (total !== req.requestedQuantity) {
      return {
        ok: false,
        error: `Reusable (${counts.reusable}) + Damaged (${counts.damaged}) + Missing (${counts.missing}) must equal ${req.requestedQuantity} borrowed units.`,
      };
    }

    if (dataMode === 'demo') {
      if (currentUser?.clubId !== req.ownerClubId) {
        return { ok: false, error: 'Only the resource owner can verify this demo return.' };
      }
      const now = new Date().toISOString();
      setState((previous) => ({
        ...previous,
        requests: previous.requests.map((item) =>
          item.id === requestId
            ? {
                ...item,
                status: 'Completed',
                returnedDate: item.returnedDate || todayISO(),
                updatedAt: now,
                verification: { ...counts, verifiedAt: now },
              }
            : item
        ),
        resources: previous.resources.map((item) =>
          item.id === req.resourceId
            ? {
                ...item,
                totalUnits: item.totalUnits - counts.damaged - counts.missing,
                availableUnits: item.availableUnits + counts.reusable,
                borrowedUnits: item.borrowedUnits - req.requestedQuantity,
              }
            : item
        ),
      }));
      showToast('Demo return verified locally.');
      return { ok: true };
    }

    try {
      const res = await api.borrowing.complete(requestId, {
        returnedQuantity: counts.reusable + counts.damaged,
        usableQuantity: counts.reusable,
        damagedQuantity: counts.damaged,
        missingQuantity: counts.missing,
        returnCondition: counts.damaged > 0 ? 'Damaged' : 'Good',
        remarks: 'Return verified by club owner',
      });
      if (res.success) {
        showToast(
          `Return verified & completed. ${counts.reusable} reusable unit${counts.reusable === 1 ? '' : 's'} returned to stock.`
        );
        await refreshBackendData();
        return { ok: true };
      }
      const code = res.error?.code;
      const errMsg =
        code === 'HTTP_409' || code === 'INVALID_STATUS_TRANSITION'
          ? res.message || 'Conflict (409): Unable to verify return due to a status or count conflict.'
          : res.message || 'Failed to verify return.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg, code };
    } catch (err) {
      await refreshBackendData();
      const errMsg = err instanceof Error
        ? err.message
        : 'Unable to verify return.';
      showToast(errMsg);
      return { ok: false, error: errMsg };
    }
  };

  // ── P1: Resource CRUD, Availability & Archive (API-backed with conflict handling) ──

  const addResource: AppContextValue['addResource'] = async (input) => {
    if (dataMode === 'demo') {
      const resource: Resource = {
        id: `demo-resource-${Date.now()}`,
        clubId: currentUser?.clubId || input.clubId,
        name: input.name.trim(),
        category: input.category,
        totalUnits: input.totalUnits,
        availableUnits: input.totalUnits,
        reservedUnits: 0,
        borrowedUnits: 0,
        condition: input.condition,
        location: input.location.trim(),
        description: input.description.trim(),
        remarks: input.remarks.trim(),
        images: input.imageUrl ? [input.imageUrl] : [],
        archived: false,
        manualUnavailable: false,
        estimatedUnitCostRM: input.estimatedUnitCostRM,
        estimatedUnitWeightKg: input.estimatedUnitWeightKg,
        createdAt: new Date().toISOString(),
      };
      setState((previous) => ({ ...previous, resources: [resource, ...previous.resources] }));
      showToast(`Added "${resource.name}" to the local demo inventory.`);
      return { ok: true, resource };
    }

    const res = await api.resources.create({
      itemName: input.name.trim(),
      category: input.category,
      description: input.description.trim(),
      totalQuantity: input.totalUnits,
      condition: input.condition,
      location: input.location.trim(),
      remarks: input.remarks.trim(),
      estimatedUnitCost: input.estimatedUnitCostRM,
      estimatedUnitWeight: input.estimatedUnitWeightKg,
    });

    if (!res.success) {
      const errMsg = res.message || 'Failed to create resource.';
      showToast(errMsg);
      return { ok: false, error: errMsg };
    }

    await refreshBackendData();
    showToast(`Added "${input.name.trim()}" to club inventory.`);
    return { ok: true };
  };

  const editResourceQuantity: AppContextValue['editResourceQuantity'] = async (
    resourceId,
    newTotal
  ) => {
    if (dataMode === 'demo') {
      const resource = state.resources.find((item) => item.id === resourceId);
      if (!resource) return { ok: false, error: 'Resource not found in demo data.' };
      if (!Number.isInteger(newTotal) || newTotal < resource.reservedUnits + resource.borrowedUnits) {
        return { ok: false, error: 'Total quantity cannot be below reserved plus borrowed units.' };
      }
      setState((previous) => ({
        ...previous,
        resources: previous.resources.map((item) =>
          item.id === resourceId
            ? {
                ...item,
                totalUnits: newTotal,
                availableUnits: newTotal - item.reservedUnits - item.borrowedUnits,
              }
            : item
        ),
      }));
      showToast(`Demo quantity updated to ${newTotal} units.`);
      return { ok: true };
    }

    const res = await api.resources.update(resourceId, { totalQuantity: newTotal });
    if (!res.success) {
      const code = res.error?.code;
      const errMsg =
        code === 'QUANTITY_CONFLICT' || code === 'HTTP_409'
          ? res.message || 'QUANTITY_CONFLICT: Cannot reduce total quantity below reserved or borrowed units.'
          : res.message || 'Failed to update resource quantity.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg, code };
    }

    await refreshBackendData();
    showToast(`Updated resource quantity to ${newTotal} units.`);
    return { ok: true };
  };

  const updateResource: AppContextValue['updateResource'] = async (resourceId, input) => {
    if (dataMode === 'demo') {
      const existing = state.resources.find((item) => item.id === resourceId);
      if (!existing) return { ok: false, error: 'Resource not found in demo data.' };
      const totalUnits = input.totalUnits ?? existing.totalUnits;
      if (totalUnits < existing.reservedUnits + existing.borrowedUnits) {
        return { ok: false, error: 'Total quantity cannot be below reserved plus borrowed units.' };
      }
      setState((previous) => ({
        ...previous,
        resources: previous.resources.map((item) =>
          item.id === resourceId
            ? {
                ...item,
                ...(input.name !== undefined ? { name: input.name.trim() } : {}),
                ...(input.category !== undefined ? { category: input.category } : {}),
                ...(input.description !== undefined ? { description: input.description.trim() } : {}),
                ...(input.condition !== undefined ? { condition: input.condition } : {}),
                ...(input.location !== undefined ? { location: input.location.trim() } : {}),
                ...(input.remarks !== undefined ? { remarks: input.remarks.trim() } : {}),
                totalUnits,
                availableUnits: totalUnits - item.reservedUnits - item.borrowedUnits,
                ...(input.estimatedUnitCostRM !== undefined
                  ? { estimatedUnitCostRM: input.estimatedUnitCostRM }
                  : {}),
                ...(input.estimatedUnitWeightKg !== undefined
                  ? { estimatedUnitWeightKg: input.estimatedUnitWeightKg }
                  : {}),
              }
            : item
        ),
      }));
      showToast(`Demo resource "${input.name?.trim() || 'item'}" updated locally.`);
      return { ok: true };
    }

    const payload: any = {};
    if (input.name) payload.itemName = input.name.trim();
    if (input.category) payload.category = input.category;
    if (input.description !== undefined) payload.description = input.description.trim();
    if (input.condition) payload.condition = input.condition;
    if (input.location !== undefined) payload.location = input.location.trim();
    if (input.remarks !== undefined) payload.remarks = input.remarks.trim();
    if (input.totalUnits !== undefined) payload.totalQuantity = input.totalUnits;
    if (input.estimatedUnitCostRM !== undefined) payload.estimatedUnitCost = input.estimatedUnitCostRM;
    if (input.estimatedUnitWeightKg !== undefined) payload.estimatedUnitWeight = input.estimatedUnitWeightKg;

    const res = await api.resources.update(resourceId, payload);
    if (!res.success) {
      const code = res.error?.code;
      const errMsg =
        code === 'QUANTITY_CONFLICT' || code === 'HTTP_409'
          ? res.message || 'QUANTITY_CONFLICT: Cannot reduce total quantity below reserved or borrowed units.'
          : res.message || 'Failed to update resource.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, error: errMsg, code };
    }

    await refreshBackendData();
    showToast(`Resource "${input.name?.trim() || 'item'}" updated successfully.`);
    return { ok: true };
  };

  const uploadResourceImage: AppContextValue['uploadResourceImage'] = async (
    resourceId,
    file
  ) => {
    if (dataMode === 'demo') {
      try {
        const imageURL = await readFileAsDataUrl(file);
        setState((previous) => ({
          ...previous,
          resources: previous.resources.map((resource) =>
            resource.id === resourceId ? { ...resource, images: [imageURL] } : resource
          ),
        }));
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not read the selected image.',
        };
      }
    }

    const response = await api.resources.uploadImage(resourceId, file);
    const imageURL = response.data?.imageURL;
    if (!response.success || !imageURL) {
      return {
        ok: false,
        error: response.message || 'Failed to upload resource photo.',
      };
    }

    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((resource) =>
        resource.id === resourceId ? { ...resource, images: [imageURL] } : resource
      ),
    }));
    await refreshBackendData();
    return { ok: true };
  };

  const toggleResourceAvailability: AppContextValue['toggleResourceAvailability'] = async (
    resourceId
  ) => {
    const existing = state.resources.find((r) => r.id === resourceId);
    if (!existing) return { ok: false, error: 'Resource not found.' };
    const newUnavailable = !existing.manualUnavailable;

    if (dataMode === 'demo') {
      setState((previous) => ({
        ...previous,
        resources: previous.resources.map((resource) =>
          resource.id === resourceId
            ? { ...resource, manualUnavailable: newUnavailable }
            : resource
        ),
      }));
      showToast(
        newUnavailable
          ? `"${existing.name}" marked Unavailable in demo mode.`
          : `"${existing.name}" is now Available in demo mode.`
      );
      return { ok: true };
    }

    const res = await api.resources.updateAvailability(resourceId, {
      isTemporarilyUnavailable: newUnavailable,
    });
    if (!res.success) {
      const errMsg = res.message || 'Failed to update resource availability.';
      showToast(errMsg);
      return { ok: false, error: errMsg };
    }

    await refreshBackendData();
    showToast(
      newUnavailable
        ? `"${existing.name}" marked Unavailable for new requests.`
        : `"${existing.name}" is now visible as Available.`
    );
    return { ok: true };
  };

  const archiveResource: AppContextValue['archiveResource'] = async (resourceId) => {
    if (dataMode === 'demo') {
      const existing = state.resources.find((resource) => resource.id === resourceId);
      if (!existing) return { ok: false, error: 'Resource not found in demo data.' };
      const hasActiveBorrowings = state.requests.some(
        (request) =>
          request.resourceId === resourceId &&
          ['Pending', 'Approved', 'Borrowed', 'Return Pending'].includes(request.status)
      );
      if (hasActiveBorrowings) {
        return {
          ok: false,
          blocked: true,
          error: 'Cannot archive a demo resource while it has active borrowing requests.',
        };
      }
      setState((previous) => ({
        ...previous,
        resources: previous.resources.map((resource) =>
          resource.id === resourceId ? { ...resource, archived: true } : resource
        ),
      }));
      showToast('Demo resource archived locally.');
      return { ok: true };
    }

    const res = await api.resources.archive(resourceId);
    if (!res.success) {
      const code = res.error?.code;
      const isConflict =
        code === 'RESOURCE_HAS_ACTIVE_BORROWINGS' || code === 'HTTP_409';
      const errMsg = isConflict
        ? res.message ||
          'RESOURCE_HAS_ACTIVE_BORROWINGS: Cannot archive resource while it has pending or active borrowings.'
        : res.message || 'Failed to archive resource.';
      showToast(errMsg);
      await refreshBackendData();
      return { ok: false, blocked: isConflict, error: errMsg, code };
    }

    await refreshBackendData();
    showToast('Resource archived. Historical records are preserved.');
    return { ok: true };
  };

  const resetDemoData = async () => {
    if (dataMode !== 'demo') return;
    try {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // Reset the in-memory demo even if storage is unavailable.
    }
    setState(loadDemoState());
    showToast('Local demo data restored to its initial state.');
  };

  const clubMap = useMemo(
    () => new Map([...state.clubs, ...remoteClubs].map((c) => [c.id, c])),
    [state.clubs, remoteClubs]
  );

  const resourceMap = useMemo(
    () => new Map([...state.resources, ...remoteResources].map((r) => [r.id, r])),
    [state.resources, remoteResources]
  );

  const requestMap = useMemo(
    () => new Map(state.requests.map((r) => [r.id, r])),
    [state.requests]
  );

  const getClubById = (id?: string | null) => {
    if (!id) return undefined;
    const direct = clubMap.get(id);
    if (direct) return direct;
    return Array.from(clubMap.values()).find(
      (c) => c.id.toLowerCase() === id.toLowerCase() || c.acronym.toLowerCase() === id.toLowerCase()
    );
  };
  const getResourceById = (id?: string | null) => (id ? resourceMap.get(id) : undefined);
  const getRequestById = (id?: string | null) => (id ? requestMap.get(id) : undefined);

  return (
    <AppContext.Provider
      value={{
        clubs: state.clubs,
        events: state.events,
        resources: state.resources,
        requests: state.requests,
        accessRequests: state.accessRequests,
        currentUser,
        currentView,
        selectedClubId,
        selectedResourceId,
        selectedRequestId,
        marketplaceSearch,
        toastMessage,
        authReady,
        dataMode,
        liveDataAvailable,
        setDataMode,
        setDemoAccount,
        clubLoading,
        cacheRemoteData,
        refreshBackendData,
        refreshAccessRequests,
        setMarketplaceSearch,
        showToast,
        navigate,
        login,
        logout,
        createClubAccount,
        updateClubDetails,
        updateOwnClubProfile,
        deactivateClub,
        reactivateClub,
        processAccessRequest,
        createEvent,
        updateEvent,
        deleteEvent,
        submitClubAccessRequest,
        submitBorrowRequest,
        approveBorrowRequest,
        rejectBorrowRequest,
        cancelBorrowRequest,
        markPickedUp,
        markReturned,
        confirmReturnVerification,
        addResource,
        editResourceQuantity,
        updateResource,
        uploadResourceImage,
        toggleResourceAvailability,
        archiveResource,
        resetDemoData,
        getClubById,
        fetchClubById,
        getResourceById,
        getRequestById,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
