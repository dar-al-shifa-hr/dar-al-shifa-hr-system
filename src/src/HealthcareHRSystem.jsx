import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Clock,
  DollarSign,
  Calendar,
  Award,
  Settings,
  LogOut,
  UserPlus,
  Trash2,
  Printer,
  Download,
  Upload,
  Sparkles,
  Copy,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';

const STORAGE_KEY = 'dar_al_shifa_hr_v1';

const DEFAULT_SETTINGS = {
  hospitalName: 'DAR AL-SHIFA HOSPITAL',
  subtitle: 'Healthcare Attendance, Shift Rotation & Payroll System',
  email: '6317776',
  mobile: '6317776',
  adminUsername: 'admin',
  adminPasscode: 'Umal4424@',
  fullTimeHours: 160,
  rewardPool: 500,
  logoDataUrl: '',
  portalUrl: '',
};

const DAYS_OF_WEEK = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const SHIFTS = ['A', 'B', 'C'];

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: DEFAULT_SETTINGS,
        staff: [],
        attendance: [],
        rotation: {},
        rewardLedger: [],
      };
    }
    const parsed = JSON.parse(raw);
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      staff: Array.isArray(parsed.staff) ? parsed.staff : [],
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
      rotation: parsed.rotation && typeof parsed.rotation === 'object' ? parsed.rotation : {},
      rewardLedger: Array.isArray(parsed.rewardLedger) ? parsed.rewardLedger : [],
    };
  } catch {
    return {
      settings: DEFAULT_SETTINGS,
      staff: [],
      attendance: [],
      rotation: {},
      rewardLedger: [],
    };
  }
}

function computePayroll(member, fullTimeHours) {
  const baseSalary = Number(member.salary) || 0;
  const missedHours = Number(member.missedHours) || 0;
  const targetHours = Math.max(1, Number(fullTimeHours) || 160);
  const hourlyRate = baseSalary / targetHours;
  const deduction = member.category === 'Training' ? 0 : missedHours * hourlyRate;
  const attendanceScore = Math.max(
    0,
    Math.min(100, Math.round(((targetHours - missedHours) / targetHours) * 100))
  );
  const netSalary = member.category === 'Training' ? 0 : Math.max(0, baseSalary - deduction);
  return { baseSalary, missedHours, deduction, netSalary, attendanceScore };
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100 p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-red-200 p-6 shadow-sm">
            <h2 className="text-base font-bold text-red-700 mb-2">Application Error</h2>
            <p className="text-xs text-slate-600 mb-4">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(STORAGE_KEY);
                window.location.reload();
              }}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Reset Local Data & Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function HealthcareHRApp() {
  const [state, setState] = useState(loadInitialState);

  const [portal, setPortal] = useState('admin_login');
  const [adminTab, setAdminTab] = useState('dashboard');
  const [adminUserInput, setAdminUserInput] = useState('admin');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showLoginPasscode, setShowLoginPasscode] = useState(false);
  const [showSettingsPasscode, setShowSettingsPasscode] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [staffSubTab, setStaffSubTab] = useState('login');
  const [loggedInStaffId, setLoggedInStaffId] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [newStaffForm, setNewStaffForm] = useState({
    name: '',
    username: '',
    password: '',
    phone: '',
    category: 'Shift',
    department: 'Nursing',
    salary: '250',
    shift: 'A',
    photoDataUrl: '',
    notes: '',
  });

  const [regForm, setRegForm] = useState({
    name: '',
    username: '',
    password: '',
    phone: '',
    category: 'Shift',
    department: 'Nursing',
    shift: 'A',
    photoDataUrl: '',
    notes: '',
  });

  const [selectedLetterStaffId, setSelectedLetterStaffId] = useState('');
  const [letterType, setLetterType] = useState('Certificate of Completion');

  const [settingsDraft, setSettingsDraft] = useState(state.settings);
  const [toast, setToast] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    setSettingsDraft(state.settings);
  }, [state.settings]);

  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashRaw = window.location.hash ? window.location.hash.replace(/^#/, '') : '';
      const hashParams = new URLSearchParams(hashRaw);
      const targetPortal = searchParams.get('portal') || hashParams.get('portal');
      const targetMode = searchParams.get('mode') || hashParams.get('mode');
      if (targetPortal === 'staff') {
        setPortal('staff');
        setStaffSubTab(targetMode === 'register' ? 'register' : 'login');
      }
    } catch {
      // Ignore URL parsing issues
    }
  }, []);

  const getShareableRegLink = () => {
    const customBase = (state.settings.portalUrl || '').trim();
    if (customBase) {
      const normalized = customBase.replace(/[?#].*$/, '').replace(/\/+$/, '');
      return `${normalized}/?portal=staff&mode=register`;
    }
    try {
      const origin = window.location.origin || '';
      if (!origin || origin === 'null' || origin.includes('usercontent.goog')) {
        return 'https://dar-al-shifa-hr.pages.dev/?portal=staff&mode=register';
      }
      const rawPath = window.location.pathname || '/';
      const nestedHttp = rawPath.indexOf('http', 1);
      const safePath = nestedHttp !== -1 ? rawPath.slice(0, nestedHttp) : rawPath;
      const cleanPath = safePath.startsWith('/') ? safePath : `/${safePath}`;
      return `${origin}${cleanPath}?portal=staff&mode=register`;
    } catch {
      return 'https://dar-al-shifa-hr.pages.dev/?portal=staff&mode=register';
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    window.clearTimeout(window.__darToastTimer);
    window.__darToastTimer = window.setTimeout(() => setToast(''), 2600);
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    const expectedUser = (state.settings.adminUsername || 'admin').trim().toLowerCase();
    const enteredUser = adminUserInput.trim().toLowerCase();
    if (
      enteredUser === expectedUser &&
      passcodeInput.trim() === (state.settings.adminPasscode || 'Umal4424@')
    ) {
      setLoginError('');
      setPasscodeInput('');
      setPortal('admin');
      setAdminTab('dashboard');
      showToast('Signed in to Admin Portal');
    } else {
      setLoginError('Invalid admin username or passcode.');
    }
  };

  const createStaffMember = ({
    name,
    username,
    password,
    phone,
    category,
    department,
    salary,
    shift,
    photoDataUrl,
    notes,
    status = 'Approved',
  }) => {
    const cleanName = name.trim();
    if (!cleanName) return null;
    const cleanUser = (username || '').trim().toLowerCase();
    const idNum = Math.floor(100 + Math.random() * 899);
    const id = `${category === 'Training' ? 'TRN' : 'STF'}-${idNum}`;
    const member = {
      id,
      name: cleanName,
      username: cleanUser || id.toLowerCase(),
      password: (password || '').trim(),
      phone: phone.trim(),
      category,
      department,
      salary: category === 'Training' ? 0 : Number(salary) || 0,
      shift: category === 'Shift' ? shift : '-',
      photoDataUrl: photoDataUrl || '',
      status,
      missedHours: 0,
      notes: notes.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      staff: [...prev.staff, member],
      rotation:
        category === 'Shift'
          ? {
              ...prev.rotation,
              [id]: {
                week1Shift: shift,
                weeks: [shift, shift, shift, shift],
                offDays: [],
              },
            }
          : prev.rotation,
    }));
    return member;
  };

  const handlePhotoChange = (e, target) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      if (target === 'reg') {
        setRegForm((p) => ({ ...p, photoDataUrl: dataUrl }));
      } else {
        setNewStaffForm((p) => ({ ...p, photoDataUrl: dataUrl }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddStaffAdmin = (e) => {
    e.preventDefault();
    const created = createStaffMember({ ...newStaffForm, status: 'Approved' });
    if (!created) return;
    setNewStaffForm({
      name: '',
      username: '',
      password: '',
      phone: '',
      category: 'Shift',
      department: 'Nursing',
      salary: '250',
      shift: 'A',
      photoDataUrl: '',
      notes: '',
    });
    showToast(`Added ${created.name} (${created.id})`);
  };

  const handleSelfRegister = (e) => {
    e.preventDefault();
    const cleanUser = regForm.username.trim().toLowerCase();
    if (!cleanUser || !regForm.password.trim()) {
      showToast('Please create a username and password.');
      return;
    }
    const exists = state.staff.some((m) => (m.username || '').toLowerCase() === cleanUser);
    if (exists) {
      showToast('Username already taken. Choose another.');
      return;
    }
    const created = createStaffMember({ ...regForm, salary: 0, status: 'Pending' });
    if (!created) return;
    setLoggedInStaffId('');
    setLoginUsername(created.username);
    setLoginPassword('');
    setStaffSubTab('login');
    setRegForm({
      name: '',
      username: '',
      password: '',
      phone: '',
      category: 'Shift',
      department: 'Nursing',
      shift: 'A',
      photoDataUrl: '',
      notes: '',
    });
    showToast(`Submitted for Admin Approval (${created.id})`);
  };

  const handleStaffLogin = (e) => {
    e.preventDefault();
    const u = loginUsername.trim().toLowerCase();
    const p = loginPassword.trim();
    const found = state.staff.find(
      (m) =>
        ((m.username || '').toLowerCase() === u || m.id.toLowerCase() === u) &&
        (m.password || '') === p
    );
    if (!found) {
      setLoginError('Invalid username/ID or password.');
      return;
    }
    if (found.status !== 'Approved') {
      setLoginError(`Your profile is currently ${found.status || 'Pending'} Admin approval.`);
      return;
    }
    setLoginError('');
    setLoggedInStaffId(found.id);
    setLoginPassword('');
    showToast(`Welcome, ${found.name}`);
  };

  const handleApprovalChange = (staffId, status) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((m) => (m.id === staffId ? { ...m, status } : m)),
    }));
    showToast(`Profile marked as ${status}`);
  };

  const handleDeleteStaff = (staffId, staffName) => {
    setState((prev) => {
      const nextRot = { ...prev.rotation };
      delete nextRot[staffId];
      return {
        ...prev,
        staff: prev.staff.filter((m) => m.id !== staffId),
        attendance: prev.attendance.filter((a) => a.staffId !== staffId),
        rotation: nextRot,
      };
    });
    if (loggedInStaffId === staffId) setLoggedInStaffId('');
    showToast(`Deleted ${staffName}`);
  };

  const handleAttendanceAction = (member, type) => {
    const now = new Date();
    const entry = {
      id: `ATT-${Date.now()}-${Math.floor(Math.random() * 99)}`,
      staffId: member.id,
      staffName: member.name,
      category: member.category,
      type,
      date: now.toISOString().slice(0, 10),
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setState((prev) => ({
      ...prev,
      attendance: [entry, ...prev.attendance],
    }));
    showToast(`${type} recorded for ${member.name}`);
  };

  const setWeek1Shift = (staffId, shift) => {
    setState((prev) => {
      const current = prev.rotation[staffId] || {
        week1Shift: 'A',
        weeks: ['A', 'A', 'A', 'A'],
        offDays: [],
      };
      return {
        ...prev,
        rotation: {
          ...prev.rotation,
          [staffId]: {
            ...current,
            week1Shift: shift,
            weeks: [shift, current.weeks?.[1] || shift, current.weeks?.[2] || shift, current.weeks?.[3] || shift],
          },
        },
      };
    });
  };

  const toggleOffDay = (staffId, day) => {
    setState((prev) => {
      const current = prev.rotation[staffId] || {
        week1Shift: 'A',
        weeks: ['A', 'A', 'A', 'A'],
        offDays: [],
      };
      const exists = current.offDays.includes(day);
      const nextOffDays = exists
        ? current.offDays.filter((d) => d !== day)
        : [...current.offDays, day];
      return {
        ...prev,
        rotation: {
          ...prev.rotation,
          [staffId]: {
            ...current,
            offDays: nextOffDays,
          },
        },
      };
    });
  };

  const autoGenerateWeeks = () => {
    setState((prev) => {
      const nextRot = { ...prev.rotation };
      prev.staff
        .filter((m) => m.category === 'Shift')
        .forEach((m, idx) => {
          const existing = nextRot[m.id] || {
            week1Shift: m.shift && SHIFTS.includes(m.shift) ? m.shift : SHIFTS[idx % 3],
            offDays: [],
          };
          const startIdx = Math.max(0, SHIFTS.indexOf(existing.week1Shift));
          const weeks = [0, 1, 2, 3].map((w) => SHIFTS[(startIdx + w) % SHIFTS.length]);
          nextRot[m.id] = {
            ...existing,
            weeks,
          };
        });
      return { ...prev, rotation: nextRot };
    });
    showToast('Generated Weeks 2, 3 & 4 with Off days preserved');
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'DAR AL-SHIFA HOSPITAL HR',
      data: state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dar-al-shifa-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded');
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const incoming = parsed.data || parsed;
        if (!incoming || !Array.isArray(incoming.staff)) {
          showToast('Invalid backup file format');
          return;
        }
        setState({
          settings: { ...DEFAULT_SETTINGS, ...(incoming.settings || {}) },
          staff: incoming.staff,
          attendance: Array.isArray(incoming.attendance) ? incoming.attendance : [],
          rotation: incoming.rotation && typeof incoming.rotation === 'object' ? incoming.rotation : {},
          rewardLedger: Array.isArray(incoming.rewardLedger) ? incoming.rewardLedger : [],
        });
        showToast('Backup restored successfully');
      } catch {
        showToast('Failed to read backup JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setSettingsDraft((prev) => ({ ...prev, logoDataUrl: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const saveSettings = (e) => {
    e.preventDefault();
    setState((prev) => ({
      ...prev,
      settings: {
        ...DEFAULT_SETTINGS,
        ...settingsDraft,
        fullTimeHours: Math.max(1, Number(settingsDraft.fullTimeHours) || 160),
        rewardPool: Math.max(0, Number(settingsDraft.rewardPool) || 0),
      },
    }));
    showToast('Hospital settings saved');
  };

  const distributeRewards = () => {
    const eligible = state.staff.filter((m) => m.category !== 'Training');
    if (eligible.length === 0) {
      showToast('No paid staff eligible for reward pool');
      return;
    }
    const scored = eligible.map((m) => ({
      member: m,
      payroll: computePayroll(m, state.settings.fullTimeHours),
    }));
    const totalScore = scored.reduce((s, x) => s + x.payroll.attendanceScore, 0) || 1;
    const entries = scored.map(({ member, payroll }) => ({
      id: `RWD-${Date.now()}-${member.id}`,
      staffId: member.id,
      staffName: member.name,
      score: payroll.attendanceScore,
      amount: Number(((payroll.attendanceScore / totalScore) * state.settings.rewardPool).toFixed(2)),
      date: new Date().toISOString().slice(0, 10),
    }));
    setState((prev) => ({
      ...prev,
      rewardLedger: [...entries, ...prev.rewardLedger],
    }));
    showToast('Reward pool distributed by attendance score');
  };

  const currentStaffMember = useMemo(
    () => state.staff.find((m) => m.id === loggedInStaffId) || null,
    [state.staff, loggedInStaffId]
  );

  const currentStaffPayroll = currentStaffMember
    ? computePayroll(currentStaffMember, state.settings.fullTimeHours)
    : null;

  const currentStaffAttendance = currentStaffMember
    ? state.attendance.filter((a) => a.staffId === currentStaffMember.id)
    : [];

  const currentStaffRotation = currentStaffMember ? state.rotation[currentStaffMember.id] : null;

  const letterStaffMember =
    state.staff.find((m) => m.id === selectedLetterStaffId) || state.staff[0] || null;

  const totalPayroll = useMemo(
    () =>
      state.staff.reduce(
        (sum, m) => sum + computePayroll(m, state.settings.fullTimeHours).netSalary,
        0
      ),
    [state.staff, state.settings.fullTimeHours]
  );

  const shiftStaff = useMemo(
    () => state.staff.filter((m) => m.category === 'Shift'),
    [state.staff]
  );

  const logoSrc = state.settings.logoDataUrl || '';

  const dashboardStats = useMemo(() => {
    const byCategory = {
      'Full-Time': state.staff.filter((m) => m.category === 'Full-Time').length,
      Shift: state.staff.filter((m) => m.category === 'Shift').length,
      Training: state.staff.filter((m) => m.category === 'Training').length,
    };
    const checkIns = state.attendance.filter((a) => a.type === 'Check-In').length;
    const checkOuts = state.attendance.filter((a) => a.type === 'Check-Out').length;

    const deptMap = {};
    state.staff.forEach((m) => {
      const dept = m.department || 'General';
      deptMap[dept] = (deptMap[dept] || 0) + 1;
    });
    const departments = Object.entries(deptMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const totalMissedHours = state.staff.reduce((sum, m) => sum + (Number(m.missedHours) || 0), 0);

    return { byCategory, checkIns, checkOuts, departments, totalMissedHours };
  }, [state.staff, state.attendance]);

  if (portal === 'admin_login') {
    return (
      <div className="min-h-screen relative flex items-center justify-center bg-slate-900 p-4 overflow-hidden">
        {logoSrc && (
          <div
            className="absolute inset-0 bg-center bg-no-repeat bg-contain opacity-15 pointer-events-none scale-110"
            style={{ backgroundImage: `url(${logoSrc})` }}
          />
        )}
        <div className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur rounded-3xl border border-slate-200 p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={state.settings.hospitalName}
                className="h-20 w-20 object-contain rounded-2xl border border-slate-200 bg-white p-1.5 mb-3"
              />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-teal-700 text-white flex items-center justify-center mb-3">
                <ShieldCheck className="w-8 h-8" />
              </div>
            )}
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {state.settings.hospitalName}
            </h1>
            <p className="text-xs text-slate-500 mt-1">Admin Login</p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Username
              </label>
              <input
                type="text"
                required
                value={adminUserInput}
                onChange={(e) => setAdminUserInput(e.target.value)}
                placeholder="admin"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Passcode
              </label>
              <div className="relative">
                <input
                  type={showLoginPasscode ? 'text' : 'password'}
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter passcode"
                  className="w-full pr-11 pl-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPasscode((prev) => !prev)}
                  aria-label={showLoginPasscode ? 'Hide passcode' : 'Show passcode'}
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-slate-500 hover:text-slate-800"
                >
                  {showLoginPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {loginError && <p className="text-xs text-red-600 mt-1.5">{loginError}</p>}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition"
            >
              Sign In to Admin Portal
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">Staff or Trainee?</span>
            <button
              type="button"
              onClick={() => {
                setPortal('staff');
                setStaffSubTab('login');
              }}
              className="font-semibold text-teal-700 hover:underline"
            >
              Open Private Staff Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="print:hidden bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={state.settings.hospitalName}
                className="h-11 w-11 object-contain rounded-xl border border-slate-200 bg-white p-1"
              />
            ) : (
              <div className="h-11 w-11 rounded-xl bg-teal-700 text-white flex items-center justify-center font-bold">
                DS
              </div>
            )}
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">
                {state.settings.hospitalName}
              </h1>
              <p className="text-[11px] text-slate-500">
                Email: {state.settings.email} • Mobile: {state.settings.mobile}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPortal('admin_login')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                portal === 'admin'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Admin Portal
            </button>
            <button
              type="button"
              onClick={() => {
                setPortal('staff');
                setStaffSubTab('login');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                portal === 'staff'
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Staff / Training Portal
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {portal === 'admin' && (
          <aside className="print:hidden w-64 shrink-0 bg-white border-r border-slate-200 relative overflow-hidden hidden md:flex flex-col justify-between p-4">
            {logoSrc && (
              <div
                className="absolute inset-x-0 bottom-6 h-48 bg-center bg-no-repeat bg-contain opacity-10 pointer-events-none"
                style={{ backgroundImage: `url(${logoSrc})` }}
              />
            )}

            <nav className="relative z-10 space-y-1">
              {[
                { id: 'dashboard', label: 'Dashboard', icon: ShieldCheck },
                { id: 'staff', label: 'Staff Directory', icon: Users },
                { id: 'attendance', label: 'Attendance', icon: Clock },
                { id: 'payroll', label: 'Payroll & Fund', icon: DollarSign },
                { id: 'rotation', label: 'Monthly Rotation', icon: Calendar },
                { id: 'letters', label: 'Certificates & Letters', icon: Award },
                { id: 'settings', label: 'Settings & Backup', icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active = adminTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAdminTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                      active
                        ? 'bg-teal-50 text-teal-800 border border-teal-200'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="relative z-10 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPortal('admin_login')}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </aside>
        )}

        <main className="flex-1 p-4 lg:p-6 space-y-6">
          {portal === 'staff' ? (
            <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Private Staff & Training Dashboard
                  </h2>
                  <p className="text-xs text-slate-500">
                    Each registered employee or trainee views only their own profile, attendance, and pay status.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStaffSubTab('login')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                      staffSubTab === 'login' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    My Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => setStaffSubTab('register')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                      staffSubTab === 'register' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Self-Register
                  </button>
                </div>
              </div>

              {staffSubTab === 'login' ? (
                !currentStaffMember ? (
                  <form onSubmit={handleStaffLogin} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Username or Staff/Trainee ID
                        </label>
                        <input
                          type="text"
                          required
                          value={loginUsername}
                          onChange={(e) => setLoginUsername(e.target.value)}
                          placeholder="e.g. halima.w or STF-123"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Password
                        </label>
                        <input
                          type="password"
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                    </div>
                    {loginError && <p className="text-xs text-red-600 font-medium">{loginError}</p>}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        Sign In to My Dashboard
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {currentStaffMember.photoDataUrl ? (
                          <img
                            src={currentStaffMember.photoDataUrl}
                            alt={currentStaffMember.name}
                            className="h-14 w-14 rounded-2xl object-cover border border-slate-300"
                          />
                        ) : (
                          <div className="h-14 w-14 rounded-2xl bg-teal-700 text-white flex items-center justify-center font-bold text-base">
                            {currentStaffMember.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {currentStaffMember.name} ({currentStaffMember.id})
                          </p>
                          <p className="text-xs text-slate-600">
                            @{currentStaffMember.username} • {currentStaffMember.category} •{' '}
                            {currentStaffMember.department} • Shift: {currentStaffMember.shift}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleAttendanceAction(currentStaffMember, 'Check-In')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Check-In
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAttendanceAction(currentStaffMember, 'Check-Out')}
                          className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold"
                        >
                          Check-Out
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLoggedInStaffId('');
                            setLoginUsername('');
                            setLoginPassword('');
                          }}
                          className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                        >
                          Sign Out
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-4 rounded-xl border border-slate-200">
                        <p className="text-xs text-slate-500">Attendance Score</p>
                        <p className="text-xl font-bold text-teal-700 mt-1">
                          {currentStaffPayroll?.attendanceScore ?? 100}%
                        </p>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200">
                        <p className="text-xs text-slate-500">Missed Hours</p>
                        <p className="text-xl font-bold text-slate-900 mt-1">
                          {currentStaffMember.missedHours || 0}h
                        </p>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200">
                        <p className="text-xs text-slate-500">Compensation</p>
                        <p className="text-xl font-bold text-emerald-700 mt-1">
                          {currentStaffMember.category === 'Training'
                            ? 'Unpaid Trainee'
                            : `$${(currentStaffPayroll?.netSalary ?? 0).toFixed(2)}`}
                        </p>
                      </div>
                    </div>

                    {currentStaffMember.category === 'Shift' && currentStaffRotation && (
                      <div className="p-4 rounded-xl border border-slate-200 text-xs">
                        <p className="font-bold text-slate-900 mb-1">My Rotation Schedule</p>
                        <p className="text-slate-600">
                          Weeks 1–4: {(currentStaffRotation.weeks || []).map((w) => `Shift ${w}`).join(' → ')} • Off
                          Days: {currentStaffRotation.offDays?.length ? currentStaffRotation.offDays.join(', ') : 'None'}
                        </p>
                      </div>
                    )}

                    <div className="p-4 rounded-xl border border-slate-200">
                      <p className="text-xs font-bold text-slate-900 mb-2">My Attendance History</p>
                      {currentStaffAttendance.length === 0 ? (
                        <p className="text-xs text-slate-500">No attendance logs yet.</p>
                      ) : (
                        <div className="space-y-1.5 text-xs">
                          {currentStaffAttendance.map((a) => (
                            <div key={a.id} className="flex justify-between py-1 border-b border-slate-100">
                              <span className="font-medium">{a.type}</span>
                              <span className="text-slate-500">
                                {a.date} • {a.time}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              ) : (
                <form onSubmit={handleSelfRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regForm.name}
                      onChange={(e) => setRegForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="e.g. Halima Warsame"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone / Mobile
                    </label>
                    <input
                      type="text"
                      value={regForm.phone}
                      onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="e.g. 6312233"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={regForm.category}
                      onChange={(e) => setRegForm((p) => ({ ...p, category: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="Shift">Shift</option>
                      <option value="Full-Time">Full-Time</option>
                      <option value="Training">Training</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Department / Track
                    </label>
                    <select
                      value={regForm.department}
                      onChange={(e) => setRegForm((p) => ({ ...p, department: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="Nursing">Nursing</option>
                      <option value="Pharmacy">Pharmacy</option>
                      <option value="Laboratory">Laboratory</option>
                      <option value="Reception">Reception</option>
                      <option value="Administration">Administration</option>
                      <option value="Midwifery Student">Midwifery Student</option>
                      <option value="Nursing Student">Nursing Student</option>
                      <option value="Lab Student">Lab Student</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Create Username
                      </label>
                      <input
                        type="text"
                        required
                        value={regForm.username}
                        onChange={(e) => setRegForm((p) => ({ ...p, username: e.target.value }))}
                        placeholder="e.g. halima.warsame"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Create Password
                      </label>
                      <input
                        type="password"
                        required
                        value={regForm.password}
                        onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                        placeholder="Minimum 6 characters"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-4 p-3 rounded-xl border border-slate-200 bg-slate-50">
                    {regForm.photoDataUrl ? (
                      <img
                        src={regForm.photoDataUrl}
                        alt="Profile Preview"
                        className="h-14 w-14 rounded-xl object-cover border border-slate-300"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-xl bg-slate-200 text-slate-500 flex items-center justify-center text-[11px] font-bold">
                        PHOTO
                      </div>
                    )}
                    <div className="flex-1 min-w-[200px]">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Profile Photo (Required for ID & Directory)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        required
                        onChange={(e) => handlePhotoChange(e, 'reg')}
                        className="block w-full text-xs text-slate-600"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                    <input
                      type="text"
                      value={regForm.notes}
                      onChange={(e) => setRegForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Optional notes"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
                    >
                      Submit Profile for Admin Approval
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <>
              <div className="print:hidden flex md:hidden gap-2 overflow-x-auto pb-1">
                {[
                  ['dashboard', 'Dashboard'],
                  ['staff', 'Staff'],
                  ['attendance', 'Attendance'],
                  ['payroll', 'Payroll'],
                  ['rotation', 'Rotation'],
                  ['letters', 'Letters'],
                  ['settings', 'Backup/Settings'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAdminTab(id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                      adminTab === id ? 'bg-teal-700 text-white' : 'bg-white border border-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {adminTab === 'dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl p-5 text-white bg-gradient-to-br from-teal-600 to-cyan-700 shadow-md shadow-teal-900/10">
                      <p className="text-xs font-medium text-teal-100">Total Staff & Trainees</p>
                      <p className="text-3xl font-extrabold mt-1.5">{state.staff.length}</p>
                      <p className="text-[11px] text-teal-100/90 mt-2">
                        {dashboardStats.byCategory['Full-Time']} Full-Time • {dashboardStats.byCategory.Shift} Shift •{' '}
                        {dashboardStats.byCategory.Training} Training
                      </p>
                    </div>
                    <div className="rounded-2xl p-5 text-white bg-gradient-to-br from-indigo-600 to-blue-700 shadow-md shadow-indigo-900/10">
                      <p className="text-xs font-medium text-indigo-100">Attendance Logs</p>
                      <p className="text-3xl font-extrabold mt-1.5">{state.attendance.length}</p>
                      <p className="text-[11px] text-indigo-100/90 mt-2">
                        {dashboardStats.checkIns} Check-In • {dashboardStats.checkOuts} Check-Out
                      </p>
                    </div>
                    <div className="rounded-2xl p-5 text-white bg-gradient-to-br from-emerald-600 to-green-700 shadow-md shadow-emerald-900/10">
                      <p className="text-xs font-medium text-emerald-100">Estimated Net Payroll</p>
                      <p className="text-3xl font-extrabold mt-1.5">${totalPayroll.toFixed(2)}</p>
                      <p className="text-[11px] text-emerald-100/90 mt-2">
                        Missed Hours: {dashboardStats.totalMissedHours}h
                      </p>
                    </div>
                    <div className="rounded-2xl p-5 text-white bg-gradient-to-br from-amber-500 to-orange-600 shadow-md shadow-amber-900/10">
                      <p className="text-xs font-medium text-amber-50">Reward Pool</p>
                      <p className="text-3xl font-extrabold mt-1.5">${state.settings.rewardPool}</p>
                      <p className="text-[11px] text-amber-50/90 mt-2">
                        {state.rewardLedger.length} Distributions Logged
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-sm font-extrabold text-slate-900">
                            Workforce & Attendance Activity
                          </h2>
                          <p className="text-xs text-slate-500">
                            Live breakdown of categories and check-in/out logs
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                          Live Data
                        </span>
                      </div>

                      {(() => {
                        const bars = [
                          { label: 'Full-Time', value: dashboardStats.byCategory['Full-Time'], color: '#0d9488' },
                          { label: 'Shift', value: dashboardStats.byCategory.Shift, color: '#2563eb' },
                          { label: 'Training', value: dashboardStats.byCategory.Training, color: '#d97706' },
                          { label: 'Check-In', value: dashboardStats.checkIns, color: '#16a34a' },
                          { label: 'Check-Out', value: dashboardStats.checkOuts, color: '#e11d48' },
                        ];
                        const maxVal = Math.max(1, ...bars.map((b) => b.value));

                        return (
                          <div className="w-full overflow-x-auto">
                            <svg viewBox="0 0 500 220" className="w-full h-56" role="img" aria-label="Workforce and Attendance Chart">
                              <line x1="36" y1="180" x2="480" y2="180" stroke="#e2e8f0" strokeWidth="2" />
                              {bars.map((b, i) => {
                                const barWidth = 62;
                                const gap = 26;
                                const x = 48 + i * (barWidth + gap);
                                const height = Math.round((b.value / maxVal) * 135);
                                const y = 180 - height;
                                return (
                                  <g key={b.label}>
                                    <rect
                                      x={x}
                                      y={y}
                                      width={barWidth}
                                      height={height}
                                      rx="10"
                                      fill={b.color}
                                    />
                                    <text
                                      x={x + barWidth / 2}
                                      y={Math.max(18, y - 8)}
                                      textAnchor="middle"
                                      className="fill-slate-800 text-[12px] font-bold"
                                    >
                                      {b.value}
                                    </text>
                                    <text
                                      x={x + barWidth / 2}
                                      y="200"
                                      textAnchor="middle"
                                      className="fill-slate-600 text-[11px] font-semibold"
                                    >
                                      {b.label}
                                    </text>
                                  </g>
                                );
                              })}
                            </svg>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                      <div>
                        <h2 className="text-sm font-extrabold text-slate-900">
                          Department & Track Coverage
                        </h2>
                        <p className="text-xs text-slate-500">
                          Distribution across hospital units and student tracks
                        </p>
                      </div>

                      {dashboardStats.departments.length === 0 ? (
                        <div className="h-56 flex flex-col items-center justify-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center p-4">
                          <p className="text-xs font-semibold text-slate-600">No department data yet</p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Add staff or trainees in Staff Directory to populate this chart.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3 pt-1">
                          {dashboardStats.departments.map((dept, idx) => {
                            const pct = Math.round((dept.count / Math.max(1, state.staff.length)) * 100);
                            const palette = [
                              'bg-teal-600',
                              'bg-indigo-600',
                              'bg-amber-500',
                              'bg-rose-500',
                              'bg-emerald-600',
                            ];
                            return (
                              <div key={dept.name} className="space-y-1">
                                <div className="flex justify-between text-xs font-semibold">
                                  <span className="text-slate-700">{dept.name}</span>
                                  <span className="text-slate-500">
                                    {dept.count} ({pct}%)
                                  </span>
                                </div>
                                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${palette[idx % palette.length]}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {adminTab === 'staff' && (
                <div className="space-y-6">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold">Shareable Registration Link</h2>
                      <p className="text-xs text-slate-500 font-mono mt-0.5 break-all">
                        {getShareableRegLink()}
                      </p>
                      {!state.settings.portalUrl && (
                        <p className="text-[11px] text-amber-700 mt-1">
                          Preview sandbox links cannot open in a new tab. Deploy to Cloudflare Pages and set Portal URL in Settings.
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(getShareableRegLink());
                        setCopiedLink(true);
                        window.setTimeout(() => setCopiedLink(false), 1800);
                        showToast('Registration link copied');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                    >
                      {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copiedLink ? 'Copied' : 'Copy Registration Link'}
                    </button>
                  </div>

                  <form
                    onSubmit={handleAddStaffAdmin}
                    className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
                  >
                    <input
                      type="text"
                      required
                      value={newStaffForm.name}
                      onChange={(e) => setNewStaffForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Full Name"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs lg:col-span-2"
                    />
                    <input
                      type="text"
                      value={newStaffForm.username}
                      onChange={(e) => setNewStaffForm((p) => ({ ...p, username: e.target.value }))}
                      placeholder="Username"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <input
                      type="password"
                      value={newStaffForm.password}
                      onChange={(e) => setNewStaffForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Password"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <select
                      value={newStaffForm.category}
                      onChange={(e) => setNewStaffForm((p) => ({ ...p, category: e.target.value }))}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="Full-Time">Full-Time</option>
                      <option value="Shift">Shift</option>
                      <option value="Training">Training</option>
                    </select>
                    <select
                      value={newStaffForm.department}
                      onChange={(e) => setNewStaffForm((p) => ({ ...p, department: e.target.value }))}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="Nursing">Nursing</option>
                      <option value="Pharmacy">Pharmacy</option>
                      <option value="Laboratory">Laboratory</option>
                      <option value="Reception">Reception</option>
                      <option value="Administration">Administration</option>
                      <option value="Midwifery Student">Midwifery Student</option>
                      <option value="Nursing Student">Nursing Student</option>
                      <option value="Lab Student">Lab Student</option>
                    </select>
                    <div className="lg:col-span-5 flex items-center gap-3">
                      <label className="text-xs font-semibold text-slate-600">Photo:</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoChange(e, 'admin')}
                        className="text-xs text-slate-600"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                    >
                      <UserPlus className="w-4 h-4" />
                      Add
                    </button>
                  </form>

                  <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-3 px-4">Photo</th>
                          <th className="py-3 px-4">ID / User</th>
                          <th className="py-3 px-4">Name</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Department</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {state.staff.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 px-4 text-center text-slate-500">
                              No staff or trainees registered yet.
                            </td>
                          </tr>
                        ) : (
                          state.staff.map((m) => (
                            <tr key={m.id}>
                              <td className="py-3 px-4">
                                {m.photoDataUrl ? (
                                  <img
                                    src={m.photoDataUrl}
                                    alt={m.name}
                                    className="h-9 w-9 rounded-lg object-cover border border-slate-200"
                                  />
                                ) : (
                                  <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center font-bold text-[10px]">
                                    {m.name.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono">
                                <div>{m.id}</div>
                                <div className="text-[11px] text-slate-400">@{m.username || m.id.toLowerCase()}</div>
                              </td>
                              <td className="py-3 px-4 font-semibold">{m.name}</td>
                              <td className="py-3 px-4">{m.category}</td>
                              <td className="py-3 px-4">{m.department}</td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                    m.status === 'Approved'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : m.status === 'Rejected'
                                      ? 'bg-red-50 text-red-700 border border-red-200'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                                  }`}
                                >
                                  {m.status || 'Approved'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                                {m.status !== 'Approved' && (
                                  <button
                                    type="button"
                                    onClick={() => handleApprovalChange(m.id, 'Approved')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                                  >
                                    Approve
                                  </button>
                                )}
                                {m.status !== 'Rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => handleApprovalChange(m.id, 'Rejected')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-semibold hover:bg-amber-100"
                                  >
                                    Reject
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStaff(m.id, m.name)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 font-semibold hover:bg-red-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === 'attendance' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <h2 className="text-base font-bold">Attendance Log</h2>
                  {state.attendance.length === 0 ? (
                    <p className="text-xs text-slate-500">No check-in/out records yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {state.attendance.map((a) => (
                        <div key={a.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                          <div>
                            <span className="font-semibold">{a.staffName}</span> ({a.staffId}) •{' '}
                            <span className="text-teal-700 font-semibold">{a.type}</span>
                          </div>
                          <span className="text-slate-500">
                            {a.date} • {a.time}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {adminTab === 'payroll' && (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold">Payroll & Reward Fund</h2>
                      <p className="text-xs text-slate-500">
                        Full-time target: {state.settings.fullTimeHours} hrs • Pool: ${state.settings.rewardPool}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={distributeRewards}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <Sparkles className="w-4 h-4" />
                      Distribute Reward Pool
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-3 px-4">Name</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Base</th>
                          <th className="py-3 px-4">Missed Hrs</th>
                          <th className="py-3 px-4">Deduction</th>
                          <th className="py-3 px-4">Net Pay</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {state.staff.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                              No staff records for payroll.
                            </td>
                          </tr>
                        ) : (
                          state.staff.map((m) => {
                            const p = computePayroll(m, state.settings.fullTimeHours);
                            return (
                              <tr key={m.id}>
                                <td className="py-3 px-4 font-semibold">{m.name}</td>
                                <td className="py-3 px-4">{m.category}</td>
                                <td className="py-3 px-4">{m.category === 'Training' ? 'Unpaid' : `$${p.baseSalary}`}</td>
                                <td className="py-3 px-4">
                                  <input
                                    type="number"
                                    min="0"
                                    value={m.missedHours || 0}
                                    onChange={(e) => {
                                      const val = Math.max(0, Number(e.target.value) || 0);
                                      setState((prev) => ({
                                        ...prev,
                                        staff: prev.staff.map((s) =>
                                          s.id === m.id ? { ...s, missedHours: val } : s
                                        ),
                                      }));
                                    }}
                                    className="w-16 px-2 py-1 rounded border border-slate-300"
                                  />
                                </td>
                                <td className="py-3 px-4 text-red-600">-${p.deduction.toFixed(2)}</td>
                                <td className="py-3 px-4 font-bold text-emerald-700">${p.netSalary.toFixed(2)}</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === 'rotation' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold">Duty Rotation Generator (Week 1 → 4 Weeks)</h2>
                      <p className="text-xs text-slate-500">
                        Click any day (Sat–Fri) to toggle OFF. Off days carry over automatically when generating Weeks 2, 3 & 4.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={autoGenerateWeeks}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                      >
                        <Sparkles className="w-4 h-4" />
                        Auto-Generate Weeks 2, 3 & 4
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                      >
                        <Printer className="w-4 h-4" />
                        Print
                      </button>
                    </div>
                  </div>

                  {shiftStaff.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      No Shift nurses added yet. Add a member with Category = Shift.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="py-3 px-3">Nurse Name</th>
                            <th className="py-3 px-3">Week 1 Shift</th>
                            {DAYS_OF_WEEK.map((d) => (
                              <th key={d} className="py-3 px-2 text-center">
                                {d}
                              </th>
                            ))}
                            <th className="py-3 px-3">Weeks 1–4</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {shiftStaff.map((m) => {
                            const rot = state.rotation[m.id] || {
                              week1Shift: 'A',
                              weeks: ['A', 'A', 'A', 'A'],
                              offDays: [],
                            };
                            return (
                              <tr key={m.id}>
                                <td className="py-3 px-3 font-semibold">{m.name}</td>
                                <td className="py-3 px-3">
                                  <select
                                    value={rot.week1Shift}
                                    onChange={(e) => setWeek1Shift(m.id, e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                                  >
                                    {SHIFTS.map((s) => (
                                      <option key={s} value={s}>
                                        Shift {s}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                {DAYS_OF_WEEK.map((day) => {
                                  const isOff = rot.offDays.includes(day);
                                  return (
                                    <td key={day} className="py-3 px-2 text-center">
                                      <button
                                        type="button"
                                        onClick={() => toggleOffDay(m.id, day)}
                                        className={`px-2.5 py-1 rounded-lg font-bold ${
                                          isOff
                                            ? 'bg-red-100 text-red-700 border border-red-200'
                                            : 'bg-teal-50 text-teal-800 border border-teal-200'
                                        }`}
                                      >
                                        {isOff ? 'OFF' : rot.week1Shift}
                                      </button>
                                    </td>
                                  );
                                })}
                                <td className="py-3 px-3 text-slate-600">
                                  {(rot.weeks || []).join(' → ')}
                                  {rot.offDays?.length ? ` (Off: ${rot.offDays.join(', ')})` : ''}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {adminTab === 'letters' && (
                <div className="space-y-4">
                  <div className="print:hidden bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={letterStaffMember?.id || ''}
                        onChange={(e) => setSelectedLetterStaffId(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      >
                        {state.staff.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.id})
                          </option>
                        ))}
                      </select>
                      <select
                        value={letterType}
                        onChange={(e) => setLetterType(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      >
                        <option value="Certificate of Completion">Certificate of Completion</option>
                        <option value="Employment Verification Letter">Employment Verification Letter</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                    >
                      <Printer className="w-4 h-4" />
                      Print A4
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl border-2 border-slate-300 p-8 max-w-3xl mx-auto">
                    <div className="flex items-center justify-between border-b-2 border-teal-700 pb-4 mb-6">
                      <div className="flex items-center gap-3">
                        {logoSrc && (
                          <img
                            src={logoSrc}
                            alt={state.settings.hospitalName}
                            className="h-14 w-14 object-contain"
                          />
                        )}
                        <div>
                          <h3 className="text-lg font-extrabold">{state.settings.hospitalName}</h3>
                          <p className="text-xs text-slate-500">Human Resources & Training Office</p>
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-600">
                        <p>Email: {state.settings.email}</p>
                        <p>Mobile: {state.settings.mobile}</p>
                      </div>
                    </div>

                    <h4 className="text-center text-base font-bold uppercase tracking-wider mb-4">
                      {letterType}
                    </h4>

                    {letterStaffMember ? (
                      <p className="text-sm leading-7 text-slate-700">
                        This certifies that <strong>{letterStaffMember.name}</strong> (ID:{' '}
                        <strong>{letterStaffMember.id}</strong>) is registered under{' '}
                        <strong>{letterStaffMember.category}</strong> in the{' '}
                        <strong>{letterStaffMember.department}</strong> department at{' '}
                        <strong>{state.settings.hospitalName}</strong>.
                      </p>
                    ) : (
                      <p className="text-sm text-slate-500">Add a staff member or trainee to preview this letter.</p>
                    )}
                  </div>
                </div>
              )}

              {adminTab === 'settings' && (
                <form onSubmit={saveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-bold">Hospital Settings, Admin Login, Logo & Backup</h2>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                    >
                      Save
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Hospital Name</label>
                      <input
                        type="text"
                        value={settingsDraft.hospitalName}
                        onChange={(e) => setSettingsDraft((p) => ({ ...p, hospitalName: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Portal URL (Cloudflare Pages)
                      </label>
                      <input
                        type="url"
                        value={settingsDraft.portalUrl || ''}
                        onChange={(e) => setSettingsDraft((p) => ({ ...p, portalUrl: e.target.value }))}
                        placeholder="https://dar-al-shifa-hr.pages.dev"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Admin Username</label>
                      <input
                        type="text"
                        value={settingsDraft.adminUsername || 'admin'}
                        onChange={(e) => setSettingsDraft((p) => ({ ...p, adminUsername: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Admin Passcode</label>
                      <div className="relative">
                        <input
                          type={showSettingsPasscode ? 'text' : 'password'}
                          value={settingsDraft.adminPasscode}
                          onChange={(e) => setSettingsDraft((p) => ({ ...p, adminPasscode: e.target.value }))}
                          className="w-full pr-10 pl-3 py-2 rounded-xl border border-slate-300 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSettingsPasscode((prev) => !prev)}
                          aria-label={showSettingsPasscode ? 'Hide passcode' : 'Show passcode'}
                          className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                        >
                          {showSettingsPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Full-Time Hours Target</label>
                      <input
                        type="number"
                        value={settingsDraft.fullTimeHours}
                        onChange={(e) => setSettingsDraft((p) => ({ ...p, fullTimeHours: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Reward Pool ($)</label>
                      <input
                        type="number"
                        value={settingsDraft.rewardPool}
                        onChange={(e) => setSettingsDraft((p) => ({ ...p, rewardPool: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold mb-1">
                        Hospital Logo (Login Background, Sidebar Watermark & A4 Letters)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="block w-full text-xs text-slate-600"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleExportBackup}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                      >
                        <Download className="w-4 h-4" />
                        Export Backup JSON
                      </button>
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer">
                        <Upload className="w-4 h-4" />
                        Import Backup JSON
                        <input type="file" accept="application/json" onChange={handleImportBackup} className="hidden" />
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                    >
                      Save Settings
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HealthcareHRApp />
    </ErrorBoundary>
  );
}
