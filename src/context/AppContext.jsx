/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  bootstrapAppData,
  restoreSeedData,
  submitApplication,
  updateApplicationStatus,
} from '../services/applicationService';
import {
  clearSession,
  getSavedSession,
  login as loginService,
  loginWithGoogleCredential as loginWithGoogleCredentialService,
  logout as logoutService,
  recoverPassword as recoverPasswordService,
  registerOwnerAccount as registerOwnerAccountService,
  resendRegistrationCode as resendRegistrationCodeService,
  saveSession,
  verifyRegistrationCode as verifyRegistrationCodeService,
} from '../services/authService';
import {
  createUserAccount as createUserAccountService,
  saveContentCatalog,
  saveSystemSettings,
  updateUserAccount as updateUserAccountService,
} from '../services/systemService';
import { createDefaultContent, createDefaultSettings } from '../../shared/systemContent.js';

const AppContext = createContext(null);

function sortApplications(applications = []) {
  return [...applications].sort(
    (left, right) =>
      new Date(right.updatedAt || right.createdAt || 0) -
      new Date(left.updatedAt || left.createdAt || 0)
  );
}

function defaultRuntime() {
  return {
    googleAuthEnabled: false,
    googleClientId: '',
    emailAutomationEnabled: false,
    emailProvider: 'not-configured',
    emailSender: '',
    useSingleOriginServer: false,
    cloudflaredReady: false,
  };
}

export function AppProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [applications, setApplications] = useState([]);
  const [content, setContent] = useState(() => createDefaultContent());
  const [settings, setSettings] = useState(() => createDefaultSettings());
  const [runtime, setRuntime] = useState(() => defaultRuntime());
  const [notificationLog, setNotificationLog] = useState([]);
  const [currentUser, setCurrentUser] = useState(() => getSavedSession());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dataMode, setDataMode] = useState('browser');

  useEffect(() => {
    if (currentUser) {
      saveSession(currentUser);
    } else {
      clearSession();
    }
  }, [currentUser]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const syncSessionState = () => {
      const savedSession = getSavedSession();

      setCurrentUser((previousUser) => {
        if (!savedSession) {
          return null;
        }

        if (previousUser?.id === savedSession.id && previousUser?.email === savedSession.email) {
          return previousUser;
        }

        return savedSession;
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncSessionState();
      }
    };

    window.addEventListener('pageshow', syncSessionState);
    window.addEventListener('focus', syncSessionState);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pageshow', syncSessionState);
      window.removeEventListener('focus', syncSessionState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const refreshData = useCallback(async (options = {}) => {
    const silent = Boolean(options?.silent);

    if (!silent) {
      setLoading(true);
    }

    try {
      const data = await bootstrapAppData();
      const nextUsers = data.users || [];
      const nextApplications = sortApplications(data.applications || []);

      setUsers(nextUsers);
      setApplications(nextApplications);
      setContent(data.content || createDefaultContent());
      setSettings(data.settings || createDefaultSettings());
      setRuntime({ ...defaultRuntime(), ...(data.runtime || {}) });
      setNotificationLog(data.notificationLog || []);
      setDataMode(data.mode || 'browser');
      setError('');

      setCurrentUser((previousUser) => {
        if (!previousUser) {
          return null;
        }

        const refreshedUser =
          nextUsers.find((user) => user.id === previousUser.id) ||
          nextUsers.find((user) => user.email === previousUser.email);

        return refreshedUser || null;
      });
    } catch (loadError) {
      setCurrentUser(null);
      setError(
        loadError instanceof Error ? loadError.message : 'Unable to load app data.'
      );
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    if (!currentUser || dataMode !== 'api') {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      refreshData({ silent: true }).catch(() => {});
    }, 8000);

    return () => window.clearInterval(intervalId);
  }, [currentUser, dataMode, refreshData]);

  const login = useCallback(async (credentials) => {
    setError('');
    const result = await loginService(credentials);
    setCurrentUser(result.user);
    return result.user;
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    setError('');
    const result = await loginWithGoogleCredentialService(credential);
    setCurrentUser(result.user);
    await refreshData();
    return result.user;
  }, [refreshData]);

  const registerOwnerAccount = useCallback(async (payload) => {
    setError('');
    return registerOwnerAccountService(payload);
  }, []);

  const verifyRegistrationCode = useCallback(async (payload) => {
    setError('');
    const result = await verifyRegistrationCodeService(payload);
    setCurrentUser(result.user);
    await refreshData();
    return result;
  }, [refreshData]);

  const resendRegistrationCode = useCallback(async (payload) => {
    setError('');
    return resendRegistrationCodeService(payload);
  }, []);

  const recoverPassword = useCallback(async (payload) => {
    setError('');
    return recoverPasswordService(payload);
  }, []);

  const logout = useCallback(() => {
    logoutService();
    setCurrentUser(null);
  }, []);

  const createApplication = useCallback(
    async (payload) => {
      try {
        setError('');
        const application = await submitApplication(payload, currentUser);

        setApplications((previous) =>
          sortApplications([
            application,
            ...previous.filter((item) => item.id !== application.id),
          ])
        );

        await refreshData();
        return application;
      } catch (createError) {
        const message =
          createError instanceof Error
            ? createError.message
            : 'Unable to submit application.';
        setError(message);
        throw createError;
      }
    },
    [currentUser, refreshData]
  );

  const updateApplication = useCallback(
    async (applicationId, changes) => {
      try {
        setError('');
        const updatedApplication = await updateApplicationStatus(
          applicationId,
          changes,
          currentUser
        );

        setApplications((previous) =>
          sortApplications(
            previous.map((application) =>
              application.id === updatedApplication.id ? updatedApplication : application
            )
          )
        );

        await refreshData();
        return updatedApplication;
      } catch (updateError) {
        const message =
          updateError instanceof Error
            ? updateError.message
            : 'Unable to update application.';
        setError(message);
        throw updateError;
      }
    },
    [currentUser, refreshData]
  );

  const createManagedUser = useCallback(
    async (payload) => {
      try {
        setError('');
        const nextUser = await createUserAccountService(payload, currentUser);
        setUsers((previous) => [...previous, nextUser]);
        await refreshData();
        return nextUser;
      } catch (createError) {
        const message =
          createError instanceof Error ? createError.message : 'Unable to create the user.';
        setError(message);
        throw createError;
      }
    },
    [currentUser, refreshData]
  );

  const updateUserRecord = useCallback(
    async (userId, changes) => {
      try {
        setError('');
        const updatedUser = await updateUserAccountService(userId, changes, currentUser);

        setUsers((previous) =>
          previous.map((user) => (user.id === updatedUser.id ? updatedUser : user))
        );

        setCurrentUser((previousUser) =>
          previousUser?.id === updatedUser.id ? updatedUser : previousUser
        );

        await refreshData();
        return updatedUser;
      } catch (updateError) {
        const message =
          updateError instanceof Error ? updateError.message : 'Unable to update the user.';
        setError(message);
        throw updateError;
      }
    },
    [currentUser, refreshData]
  );

  const updateContentCatalog = useCallback(async (nextContent) => {
    try {
      setError('');
      const savedContent = await saveContentCatalog(nextContent);
      setContent(savedContent);
      await refreshData();
      return savedContent;
    } catch (contentError) {
      const message =
        contentError instanceof Error
          ? contentError.message
          : 'Unable to save requirements and fees.';
      setError(message);
      throw contentError;
    }
  }, [refreshData]);

  const updateSystemSettings = useCallback(async (settingsChanges) => {
    try {
      setError('');
      const savedSettings = await saveSystemSettings(settingsChanges);
      setSettings(savedSettings);
      await refreshData();
      return savedSettings;
    } catch (settingsError) {
      const message =
        settingsError instanceof Error
          ? settingsError.message
          : 'Unable to save system settings.';
      setError(message);
      throw settingsError;
    }
  }, [refreshData]);

  const resetData = useCallback(async () => {
    try {
      setError('');
      const data = await restoreSeedData();
      const nextUsers = data.users || [];
      const nextApplications = sortApplications(data.applications || []);

      setUsers(nextUsers);
      setApplications(nextApplications);
      setContent(data.content || createDefaultContent());
      setSettings(data.settings || createDefaultSettings());
      setRuntime({ ...defaultRuntime(), ...(data.runtime || {}) });
      setNotificationLog(data.notificationLog || []);
      setDataMode(data.mode || 'api');

      setCurrentUser((previousUser) => {
        if (!previousUser) {
          return null;
        }

        const refreshedUser =
          nextUsers.find((user) => user.id === previousUser.id) ||
          nextUsers.find((user) => user.email === previousUser.email);

        return refreshedUser || null;
      });

      return data;
    } catch (resetError) {
      const message =
        resetError instanceof Error
          ? resetError.message
          : 'Unable to restore system seed data.';
      setError(message);
      throw resetError;
    }
  }, []);

  const value = useMemo(
    () => ({
      applications,
      content,
      createApplication,
      createManagedUser,
      currentUser,
      dataMode,
      error,
      loading,
      login,
      loginWithGoogle,
      logout,
      notificationLog,
      publicAnnouncement: settings.publicAnnouncement,
      recoverPassword,
      refreshData,
      registerOwnerAccount,
      resendRegistrationCode,
      resetData,
      verifyRegistrationCode,
      runtime,
      settings,
      staffActionReminder: settings.staffActionReminder,
      updateApplication,
      updateContentCatalog,
      updateSystemSettings,
      updateUserRecord,
      users,
    }),
    [
      applications,
      content,
      createApplication,
      createManagedUser,
      currentUser,
      dataMode,
      error,
      loading,
      login,
      loginWithGoogle,
      logout,
      notificationLog,
      recoverPassword,
      refreshData,
      registerOwnerAccount,
      resendRegistrationCode,
      resetData,
      verifyRegistrationCode,
      runtime,
      settings,
      updateApplication,
      updateContentCatalog,
      updateSystemSettings,
      updateUserRecord,
      users,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider.');
  }

  return context;
}
