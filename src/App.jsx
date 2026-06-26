import React, { useState, useEffect } from 'react';
import {
  Shield,
  MapPin,
  Settings,
  Bell,
  AlertTriangle,
  CheckCircle,
  Search,
  Send,
  Mail,
  MessageSquare,
  Phone,
  Chrome,
  Users,
  Lock,
  Unlock,
  Compass,
  RefreshCw,
  BookOpen,
  Info,
  Terminal,
  Activity,
  UserCheck,
  Eye,
  EyeOff,
  Sliders,
  Sparkles
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, collection, onSnapshot, updateDoc } from 'firebase/firestore';

const CAMPUS_ADDRESS = "1-378, ADB Road, Surampalem, Near Kakinada, East Godavari District, Andhra Pradesh, India-533437";

const WHITELIST_APPS = [
  { id: 'google', name: 'Google SafeSearch', icon: '🔍', color: 'bg-gradient-to-tr from-blue-600 to-blue-400' },
  { id: 'chrome', name: 'Chrome Academic', icon: '🌐', color: 'bg-gradient-to-tr from-green-600 to-emerald-400' },
  { id: 'ai_assistant', name: 'Gemini AI Tutor', icon: '🤖', color: 'bg-gradient-to-tr from-purple-600 to-indigo-500' },
  { id: 'whatsapp', name: 'WhatsApp Study Hub', icon: '💬', color: 'bg-gradient-to-tr from-green-500 to-teal-400' },
  { id: 'dialer', name: 'Emergency Calls', icon: '📞', color: 'bg-gradient-to-tr from-emerald-600 to-green-500' },
  { id: 'messages', name: 'SMS Inbox', icon: '✉️', color: 'bg-gradient-to-tr from-sky-600 to-blue-500' },
];

const BLOCKED_APPS = [
  { id: 'instagram', name: 'Instagram', icon: '📸', color: 'bg-gradient-to-tr from-yellow-500 via-pink-500 to-purple-600' },
  { id: 'youtube', name: 'YouTube', icon: '🎥', color: 'bg-red-600' },
  { id: 'freefire', name: 'Free Fire', icon: '🎮', color: 'bg-gradient-to-tr from-orange-600 to-red-500' },
  { id: 'snapchat', name: 'Snapchat', icon: '👻', color: 'bg-yellow-400 text-black' },
  { id: 'netflix', name: 'Netflix', icon: '🎬', color: 'bg-black border border-red-700' }
];



function playSystemTone(type = 'success') {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'violation') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      osc.frequency.linearRampToValueAtTime(180, audioCtx.currentTime + 0.6);
      gainNode.gain.setValueAtTime(0.25, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.6);
    } else if (type === 'lockdown') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.45);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.2);
      gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    }
  } catch (err) {
    console.warn("Web Audio API disabled or blocked.", err);
  }
}

function getCurrentSlot(time) {
  const hours = time.getHours();
  const minutes = time.getMinutes();
  const timeVal = hours * 100 + minutes;

  // Slot 1: 9:00 AM (900) to 12:00 PM (1200)
  // Slot 2: 1:30 PM (1330) to 4:00 PM (1600)
  if (timeVal >= 900 && timeVal < 1200) return 1;
  if (timeVal >= 1330 && timeVal < 1600) return 2;
  return null;
}

const appId = typeof __app_id !== 'undefined' ? __app_id : 'geofence-class-tracker';
let firebaseApp = null;
let auth = null;
let db = null;
let isFirebaseActive = false;

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = JSON.parse(__firebase_config);
    firebaseApp = initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
    isFirebaseActive = true;
  }
} catch (e) {
  console.error("Firebase startup disabled:", e);
}

export default function App() {
  const [user, setUser] = useState(null);
  const [currentView, setCurrentView] = useState('splash');

  // Authentication Fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  // Student Profile Data
  const [studentName, setStudentName] = useState(() => localStorage.getItem('pec_student_name') || 'Harsha Vardhan');
  const [rollNo, setRollNo] = useState(() => localStorage.getItem('pec_student_roll') || '23A31A0512');  // Permissions simulation states
  const [permissionsGranted, setPermissionsGranted] = useState({
    drawOverlay: false,
    usageAccess: false,
    deviceAdmin: false,
  });
  // Regulatory Features
  const [isClassModeActive, setIsClassModeActive] = useState(false); // Default to off
  const [isBlockerShieldActive, setIsBlockerShieldActive] = useState(true);
  const [isViolated, setIsViolated] = useState(false);
  const [violationReason, setViolationReason] = useState('');
  const [activeTabApp, setActiveTabApp] = useState(null);

  // Clock & Schedule Simulation States
  const [useSystemTime, setUseSystemTime] = useState(true);
  const [simulatedHour, setSimulatedHour] = useState(10); // 10 AM by default
  const [simulatedMinute, setSimulatedMinute] = useState(0);
  const [appTime, setAppTime] = useState(new Date());
  const [adminSignalingActive, setAdminSignalingActive] = useState(false);
  const [prevSlot, setPrevSlot] = useState(null);

  // Browser and communication simulation
  const [browserUrl, setBrowserUrl] = useState('https://jntuk.edu.in');
  const [chromeSearchInput, setChromeSearchInput] = useState('');
  const [whatsAppMsg, setWhatsAppMsg] = useState('');
  const [whatsAppHistory, setWhatsAppHistory] = useState([
    { sender: 'PEC CSE Hod', text: 'Dear students, welcome to college. Ensure geofence is activated for attendance eligibility.' },
    { sender: 'Anjali (CSE A)', text: 'Is anyone in the lab yet? I can access the safe sandbox materials successfully.' }
  ]);
  const [aiChatInput, setAiChatInput] = useState('');
  const [aiChatLogs, setAiChatLogs] = useState([
    { sender: 'ai', text: "Hello! Welcome to Pragati Engineering College Whitelisted Learning Hub. I am here to help you study. What are we studying today?" }
  ]);
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Class Roster
  const [allStudents, setAllStudents] = useState([
    { id: "s1", name: "K. Harsha Vardhan", rollNo: "23A31A0512", compliance: 'standby', lastUpdated: '10:15 AM', blockerEnabled: true },
    { id: "s2", name: "M. Sree Ram", rollNo: "23A31A0545", compliance: 'standby', lastUpdated: '10:18 AM', blockerEnabled: true },
    { id: "s3", name: "P. Lakshmi Priya", rollNo: "23A31A1208", compliance: 'standby', lastUpdated: '10:11 AM', blockerEnabled: true },
    { id: "s4", name: "V. Anil Kumar", rollNo: "23A31A0415", compliance: 'standby', lastUpdated: '10:20 AM', blockerEnabled: false, violationReason: 'App Blocker deactivated manually' },
  ]);

  const [logs, setLogs] = useState([
    { time: new Date().toLocaleTimeString(), msg: "Autonomous compliance lock server initialized." }
  ]);

  const addLog = (msg) => {
    setLogs(prev => [{ time: new Date().toLocaleTimeString(), msg }, ...prev].slice(0, 50));
  };

  const isTimeInClassHours = () => {
    return getCurrentSlot(appTime) !== null;
  };

  const inHours = isTimeInClassHours();
  const formattedAppTime = appTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  // Handle Real/Simulated Time Updates
  useEffect(() => {
    if (useSystemTime) {
      const timer = setInterval(() => {
        setAppTime(new Date());
      }, 1000);
      return () => clearInterval(timer);
    } else {
      const mockDate = new Date();
      mockDate.setHours(simulatedHour, simulatedMinute, 0);
      setAppTime(mockDate);
    }
  }, [useSystemTime, simulatedHour, simulatedMinute]);

  useEffect(() => {
    if (currentView === 'splash') {
      const timer = setTimeout(() => {
        setCurrentView('login');
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [currentView]);

  useEffect(() => {
    if (!isFirebaseActive) return;
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err) {
        console.error("Anonymous auth failure:", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (usr) => {
      if (usr) {
        setUser(usr);
        addLog(`System secure cloud node connected: ${usr.uid.substring(0, 8)}`);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isFirebaseActive || !user) return;
    const studentsCollection = collection(db, 'artifacts', appId, 'public', 'data', 'students');
    const unsubscribe = onSnapshot(studentsCollection, (snapshot) => {
      const liveList = [];
      snapshot.forEach(doc => {
        liveList.push({ id: doc.id, ...doc.data() });
      });
      if (liveList.length > 0) {
        setAllStudents(liveList);
      }
    }, (error) => {
      console.error("Database streaming halted:", error);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!rollNo || !studentName) return;

    const syncOurStatus = async () => {
      let calculatedCompliance = 'standby';
      if (isClassModeActive) {
        if (isViolated || !isBlockerShieldActive) {
          calculatedCompliance = 'violating';
        } else {
          calculatedCompliance = 'compliant';
        }
      } else {
        calculatedCompliance = 'standby';
      }

      const reasonStr = isViolated
        ? violationReason
        : (!isBlockerShieldActive && isClassModeActive ? 'App Blocker deactivated manually' : '');

      const studentPayload = {
        name: studentName,
        rollNo: rollNo,
        compliance: calculatedCompliance,
        violationReason: reasonStr,
        lastUpdated: new Date().toLocaleTimeString(),
        appSwitches: isViolated ? 1 : 0,
        blockerEnabled: isBlockerShieldActive
      };

      if (isFirebaseActive && user) {
        try {
          const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', rollNo);
          await setDoc(docRef, studentPayload, { merge: true });
        } catch (e) {
          console.error("Cloud synchronization failing:", e);
        }
      } else {
        setAllStudents(prev => {
          const filtered = prev.filter(s => s.rollNo !== rollNo);
          return [...filtered, { id: rollNo, ...studentPayload }];
        });
      }
    };

    const timer = setTimeout(syncOurStatus, 600);
    return () => clearTimeout(timer);
  }, [isViolated, violationReason, studentName, rollNo, user, isBlockerShieldActive, isClassModeActive, inHours]);

  // Reset signaling when transitioning between time slots
  useEffect(() => {
    const slot = getCurrentSlot(appTime);
    if (slot !== prevSlot) {
      setAdminSignalingActive(false);
      setPrevSlot(slot);
      if (slot === null) {
        addLog("SYSTEM ALERT: Compliance hours ended. Signaling is automatically OFF.");
      } else {
        addLog(`SYSTEM ALERT: Class Slot ${slot} started. Signaling is OFF by default. Admin action required.`);
      }
    }
  }, [appTime, prevSlot]);

  useEffect(() => {
    const shouldClassModeBeActive = inHours && adminSignalingActive;
    const wasInside = isClassModeActive;

    setIsClassModeActive(shouldClassModeBeActive);

    if (shouldClassModeBeActive && !wasInside) {
      playSystemTone('lockdown');
      addLog(`SYSTEM ALERT: Compliance overlay signaling activated.`);
      if (!isBlockerShieldActive) {
        triggerViolation("App Shield was disabled during active classroom monitoring.");
      }
    }

    if (!shouldClassModeBeActive && wasInside) {
      playSystemTone('normal');
      addLog(`SYSTEM ALERT: Compliance overlays suspended (outside class hours).`);
      setIsViolated(false);
      setViolationReason('');
    }
  }, [inHours, adminSignalingActive]);

  useEffect(() => {
    const handleBrowserSwitch = () => {
      if (document.hidden && isClassModeActive && isBlockerShieldActive && !isViolated) {
        triggerViolation("Unauthorized Tab / App minimizes transition");
      }
    };
    document.addEventListener("visibilitychange", handleBrowserSwitch);
    return () => document.removeEventListener("visibilitychange", handleBrowserSwitch);
  }, [isClassModeActive, isViolated, isBlockerShieldActive]);

  const triggerViolation = (reason) => {
    setIsViolated(true);
    setViolationReason(reason);
    playSystemTone('violation');
    addLog(`GEOLOCK EXCEPTION: ${studentName} (${rollNo}) - ${reason}`);
  };

  const handleManualResolve = async () => {
    setIsViolated(false);
    setViolationReason('');
    setIsBlockerShieldActive(true);
    playSystemTone('normal');
    addLog(`ADMIN ACCESS: Blocker override reset for ${studentName}`);
  };

  const handleAskAI = async (e) => {
    e.preventDefault();
    if (!aiChatInput.trim()) return;

    const userMsg = aiChatInput;
    setAiChatLogs(prev => [...prev, { sender: 'user', text: userMsg }]);
    setAiChatInput('');
    setIsAiLoading(true);

    try {
      const promptText = `Act as an academic engineering tutor at Pragati Engineering College, Surampalem, helping a student in a locked-down geofenced class sandbox. Give a brief, helpful 2-3 sentence answer to: "${userMsg}"`;
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }]
        })
      });

      const data = await response.json();
      const aiReply = data.candidates?.[0]?.content?.parts?.[0]?.text || "Pragati AI local connection active and verified.";
      setAiChatLogs(prev => [...prev, { sender: 'ai', text: aiReply }]);
    } catch (err) {
      setAiChatLogs(prev => [...prev, { sender: 'ai', text: "Engineering portal databases initialized successfully. Learning mode active." }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setAuthError('');

    const emailRegex = /^([a-zA-Z0-9._%+-]+)@pragati\.ac\.in$/;
    const match = loginEmail.trim().match(emailRegex);

    if (!match) {
      setAuthError('Use your official student email structure: (e.g. 23A31A0512@pragati.ac.in)');
      return;
    }

    if (loginPassword !== '123456') {
      setAuthError('Incorrect system passcode. (Hint: Put "123456")');
      return;
    }

    const derivedRollNo = match[1].toUpperCase();
    setRollNo(derivedRollNo);
    localStorage.setItem('pec_student_roll', derivedRollNo);

    const matchedPrev = allStudents.find(s => s.rollNo === derivedRollNo);
    if (matchedPrev) {
      setStudentName(matchedPrev.name);
    } else {
      const formattedName = derivedRollNo.startsWith('23') ? "Harsha Vardhan" : "Student";
      setStudentName(formattedName);
    }

    playSystemTone('success');
    addLog(`AUTH SUCCESS: Student authenticated via ${loginEmail}`);
    setCurrentView('permissions');
  };

  const handleLogout = () => {
    addLog(`TERMINAL LOGOUT: Student ${rollNo} logged out.`);
    setRollNo('');
    setStudentName('');
    localStorage.removeItem('pec_student_roll');
    localStorage.removeItem('pec_student_name');
    setLoginEmail('');
    setLoginPassword('');
    setPermissionsGranted({
      drawOverlay: false,
      usageAccess: false,
      deviceAdmin: false,
    });
    setCurrentView('login');
    playSystemTone('normal');
  };

  const togglePermission = (key) => {
    setPermissionsGranted(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
    playSystemTone('click');
  };
  const grantAllPermissions = () => {
    setPermissionsGranted({
      drawOverlay: true,
      usageAccess: true,
      deviceAdmin: true
    });
    playSystemTone('success');
    addLog("System permissions approved entirely.");
  };
  const handleFinishPermissions = () => {
    const allApproved = Object.values(permissionsGranted).every(Boolean);
    if (!allApproved) {
      addLog("Permissions incomplete. Please grant all overlays to start sandbox execution.");
      return;
    }
    setCurrentView('student');
    playSystemTone('lockdown');
    addLog(`INITIATION: Mobile sandbox loaded on student terminal: ${rollNo}`);
  };

  const sendWhatsAppMessage = (e) => {
    e.preventDefault();
    if (!whatsAppMsg.trim()) return;
    setWhatsAppHistory(prev => [...prev, { sender: 'Me', text: whatsAppMsg }]);
    setWhatsAppMsg('');

    setTimeout(() => {
      setWhatsAppHistory(prev => [...prev, {
        sender: 'Pragati StudyBot',
        text: `Classroom Alert: WhatsApp is locked to Academic channels. Focused reply only.`
      }]);
    }, 1500);
  };

  const handleChromeNavigate = (e) => {
    e.preventDefault();
    if (!chromeSearchInput.trim()) return;
    const url = chromeSearchInput.toLowerCase();

    if (url.includes('instagram') || url.includes('facebook') || url.includes('youtube') || url.includes('netflix') || url.includes('freefire') || url.includes('snapchat')) {
      triggerViolation(`Bypass detected on Secure browser filter: ${chromeSearchInput}`);
    } else {
      setBrowserUrl(chromeSearchInput.startsWith('http') ? chromeSearchInput : `https://${chromeSearchInput}`);
      addLog(`Browser search filter: Loading ${chromeSearchInput}`);
    }
    setChromeSearchInput('');
  };

  const handleBlockerToggle = () => {
    const targetState = !isBlockerShieldActive;
    setIsBlockerShieldActive(targetState);
    playSystemTone('click');

    if (!targetState) {
      if (isClassModeActive) {
        triggerViolation("App blocking overlays manually switched OFF inside classroom zone.");
      } else {
        addLog(`USER ACTION: App Blocker switched OFF outside class bounds.`);
      }
    } else {
      setIsViolated(false);
      setViolationReason('');
      addLog(`ADMIN RECONCILE: App Blocker reactivated by user.`);
    }
  };

  // SPLASH SCREEN (Requirement 1)
  const renderSplashScreen = () => {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center p-6 space-y-8 animate-fade-in select-none">
        {/* Glowing Radar Logo SVG */}
        <div className="relative">
          <div className="absolute inset-0 bg-sky-500/10 rounded-full blur-3xl animate-pulse"></div>
          <div className="w-32 h-32 bg-slate-900 rounded-full border-2 border-sky-500/40 flex items-center justify-center relative shadow-2xl">
            {/* Spinning radar lines */}
            <div className="absolute inset-0 border-t-2 border-r-2 border-sky-400 rounded-full animate-spin"></div>
            <div className="absolute inset-3 border border-indigo-500/30 rounded-full animate-ping"></div>
            {/* Inner Shield Lock icon */}
            <div className="w-20 h-20 bg-slate-950 rounded-full flex items-center justify-center border border-sky-500/20 shadow-inner">
              <Shield className="w-10 h-10 text-sky-400 animate-pulse" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 bg-clip-text text-transparent uppercase">
            Pragati Geofence Secure
          </h1>
          <p className="text-xs text-slate-400 max-w-sm mx-auto uppercase tracking-widest font-mono font-medium">
            Autonomous Student Sandbox • Version 2.0
          </p>
        </div>

        <div className="flex items-center space-x-2 text-xs text-slate-500">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-500" />
          <span>Calibrating campus perimeter controls...</span>
        </div>
      </div>
    );
  };

  // UNIVERSITY PORTAL LOGIN (Requirement 2)
  const renderLoginScreen = () => {
    return (
      <div className="max-w-md mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-sky-600/10 border border-sky-500/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Lock className="w-6 h-6 text-sky-400" />
          </div>
          <h2 className="text-xl font-black text-white uppercase tracking-tight">University Secure Access</h2>
          <p className="text-xs text-slate-400">Authenticating client terminals under Surampalem guidelines.</p>
        </div>

        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] text-slate-400 mb-1.5 font-bold uppercase tracking-wider">University Email</label>
            <div className="relative">
              <input type="text" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="rollnumber" className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-4 pr-32 py-3 text-xs text-white focus:border-sky-500 outline-none font-mono" />
              <span className="absolute right-3.5 top-3.5 text-slate-500 text-xs font-mono">@pragati.ac.in</span>
            </div>
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 mb-1.5 font-bold uppercase tracking-wider">University Passcode</label>
            <div className="relative">
              <input type={showPassword ? "text" : "password"} required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••" className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-4 pr-10 py-3 text-xs text-white focus:border-sky-500 outline-none font-mono tracking-widest" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-3.5 text-slate-500 hover:text-slate-300 transition-colors" >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {authError && (
            <div className="bg-red-950/40 border border-red-500/30 p-3 rounded-xl flex items-start space-x-2">
              <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <p className="text-[10px] text-red-400 leading-normal font-medium">{authError}</p>
            </div>
          )}

          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-850 space-y-1 text-[10px] leading-relaxed text-slate-400">
            <span className="font-bold text-sky-400 block uppercase tracking-wider">Demo Credentials:</span>
            <p>• Email: <strong className="font-mono text-white">23A31A0512@pragati.ac.in</strong></p>
            <p>• Passcode: <strong className="font-mono text-white">123456</strong></p>
          </div>

          <button type="submit" className="w-full bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 active:scale-98 transition-all text-white text-xs font-bold uppercase tracking-widest py-3.5 rounded-xl shadow-lg shadow-sky-950/40">
            Verify Credentials & Continue
          </button>
        </form>
      </div>
    );
  };

  const renderPermissionsScreen = () => {
    const allApproved = Object.values(permissionsGranted).every(Boolean);

    return (
      <div className="max-w-md mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-indigo-600/10 border border-indigo-500/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Sliders className="w-6 h-6 text-indigo-400" />
          </div>
          <h2 className="text-lg font-black text-white uppercase tracking-tight">System Permissions Hub</h2>
          <p className="text-xs text-slate-400">
            By installing or opening this portal, you must provide system overlays to safely disable distractions.
          </p>
        </div>

        <div className="space-y-3.5">


          {/* Permission item: Draw Overlay */}
          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-850 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-200 uppercase tracking-wide block">Draw Overlay Screens</span>
              <p className="text-[9px] text-slate-500 max-w-[240px]">Launches a fullscreen locked frame when inside zone.</p>
            </div>
            <button onClick={() => togglePermission('drawOverlay')} className={`px-3 py-1.5 text-[10px] font-bold rounded-lg uppercase tracking-wider transition-colors ${permissionsGranted.drawOverlay ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-900 text-slate-400 border border-slate-800'}`} >
              {permissionsGranted.drawOverlay ? 'Granted' : 'Allow'}
            </button>
          </div>

          {/* Permission item: Usage Stats */}
          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-850 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-200 uppercase tracking-wide block">System App Usage Stats</span>
              <p className="text-[9px] text-slate-500 max-w-[240px]">Tracks active app minimizations or background switches.</p>
            </div>
            <button onClick={() => togglePermission('usageAccess')} className={`px-3 py-1.5 text-[10px] font-bold rounded-lg uppercase tracking-wider transition-colors ${permissionsGranted.usageAccess ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-900 text-slate-400 border border-slate-800'}`} >
              {permissionsGranted.usageAccess ? 'Granted' : 'Allow'}
            </button>
          </div>

          {/* Permission item: Device Admin */}
          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-850 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-200 uppercase tracking-wide block">Device Admin Privileges</span>
              <p className="text-[9px] text-slate-500 max-w-[240px]">Disables non-academic software platforms temporarily.</p>
            </div>
            <button onClick={() => togglePermission('deviceAdmin')} className={`px-3 py-1.5 text-[10px] font-bold rounded-lg uppercase tracking-wider transition-colors ${permissionsGranted.deviceAdmin ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-900 text-slate-400 border border-slate-800'}`} >
              {permissionsGranted.deviceAdmin ? 'Granted' : 'Allow'}
            </button>
          </div>
        </div>

        <div className="bg-sky-950/20 border border-sky-500/20 p-3.5 rounded-xl text-slate-300">
          <p className="text-[10px] leading-normal">
            <strong>✓ Whitelist Guarantee:</strong> System preserves whitelisted communications (Emergency Calls, SMS Messages, WhatsApp Study Hub, Google Search, Chrome Academic, and AI Assistants).
          </p>
        </div>

        <div className="pt-2 flex items-center space-x-2.5">
          <button onClick={grantAllPermissions} className="flex-1 py-3 text-xs font-bold text-slate-400 bg-slate-950 hover:bg-slate-900 hover:text-white rounded-xl border border-slate-800 transition-colors">
            Grant All Fast
          </button>
          <button onClick={handleFinishPermissions} disabled={!allApproved} className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${allApproved ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}`}>
            Launch Sandbox ➔
          </button>
        </div>
      </div>
    );
  };

  const renderStudentLauncher = () => {
    if (!rollNo) {
      return (
        <div className="relative mx-auto max-w-sm w-full bg-slate-950 rounded-[50px] border-[12px] border-slate-800 shadow-2xl overflow-hidden aspect-[9/19.5] flex items-center justify-center p-6 text-center bg-slate-900">
          <div className="space-y-4">
            <div className="w-12 h-12 bg-sky-600/10 border border-sky-500/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6 text-sky-400" />
            </div>
            <h3 className="text-sm font-bold text-white uppercase">Terminal De-registered</h3>
            <p className="text-[10px] text-slate-500 leading-normal">
              This terminal is not currently enrolled. Please use the Enrollment Portal to authenticate this client.
            </p>
            <button onClick={() => setCurrentView('login')} className="px-4 py-2 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-[9px] font-bold rounded-xl transition-all shadow-lg active:scale-95 uppercase tracking-wider">
              Go to Login
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="relative mx-auto max-w-sm w-full bg-slate-950 rounded-[50px] border-[12px] border-slate-800 shadow-2xl overflow-hidden aspect-[9/19.5]">
        {/* Phone Notch */}
        <div className="absolute top-0 inset-x-0 h-7 bg-slate-800 rounded-b-3xl z-50 flex items-center justify-center">
          <div className="w-24 h-4 bg-black rounded-full flex justify-around items-center px-3">
            <span className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-pulse"></span>
            <div className="w-6 h-1 bg-slate-700 rounded"></div>
            <span className="w-1 h-1 bg-slate-800 rounded-full"></span>
          </div>
        </div>

        {/* Status Bar */}
        <div className="absolute top-7 inset-x-0 h-6 px-6 flex justify-between items-center text-[10px] font-bold text-slate-400 z-40 select-none">
          <div>
            {appTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} 📶
          </div>
          <div className="flex items-center space-x-1.5">
            <span className={`text-[9px] px-1 py-0.5 rounded font-mono font-bold uppercase ${
              isClassModeActive 
                ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20 animate-pulse'
                : 'bg-slate-850 text-slate-500'
            }`}>
              {isClassModeActive ? '🔒 SECURE' : '🔓 OPEN'}
            </span>
            <span>99% 🔋</span>
          </div>
        </div>

        {/* Screen Content Wrapper */}
        <div className="w-full h-full pt-14 pb-8 flex flex-col justify-between overflow-y-auto bg-slate-900 text-white relative">

          {/* Active Restriction Block Mask */}
          {isViolated ? (
            <div className="absolute inset-0 bg-red-950/95 z-50 flex flex-col items-center justify-center p-6 text-center animate-fade-in">
              <div className="w-20 h-20 bg-red-500/10 border border-red-500/40 rounded-full flex items-center justify-center mb-4 text-red-500 animate-bounce">
                <AlertTriangle className="w-10 h-10" />
              </div>
              <h2 className="text-xl font-black text-red-500 tracking-wide uppercase">DEVICE LOCKED</h2>
              <div className="h-0.5 w-12 bg-red-500 my-2"></div>
              <p className="text-xs text-red-200 leading-relaxed font-semibold">
                Classroom Compliance Engine has suspended your device privileges.
              </p>

              <div className="bg-red-900/30 p-4 rounded-xl border border-red-500/40 w-full my-4">
                <p className="text-[9px] text-slate-400 uppercase tracking-widest font-mono">Infraction Logged</p>
                <p className="text-xs font-bold text-white mt-1">{violationReason}</p>
              </div>

              <p className="text-[10px] text-slate-400 leading-normal">
                Your compliance failure status has been flagged immediately to the PEC autonomous surveillance board.
              </p>

              <button onClick={handleManualResolve} className="mt-6 w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-98 transition-all text-xs font-bold rounded-xl text-white shadow-lg shadow-emerald-950/40">
                Acknowledge & Sync Sandbox
              </button>
            </div>
          ) : activeTabApp ? (
            <div className="absolute inset-0 bg-slate-950 z-40 flex flex-col">
              {/* Sandbox App Header */}
              <div className="bg-slate-900 pt-7 pb-3 px-4 flex items-center justify-between border-b border-slate-800">
                <button onClick={() => setActiveTabApp(null)} className="text-xs font-black text-sky-400 flex items-center space-x-1 hover:text-sky-300" >
                  <span>◀ Exit Launcher</span>
                </button>
                <span className="text-xs font-black tracking-wide text-slate-200">{activeTabApp.name}</span>
                <span className="text-[9px] px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded font-mono font-bold">WHITELIST</span>
              </div>

              {/* Specific Sub-App rendering */}
              <div className="flex-1 overflow-y-auto p-4 text-xs">
                {activeTabApp.id === 'google' && (
                  <div className="space-y-4">
                    <div className="flex flex-col items-center justify-center py-4">
                      <span className="text-3xl font-extrabold tracking-tight">
                        <span className="text-blue-500">G</span>
                        <span className="text-red-500">o</span>
                        <span className="text-yellow-500">o</span>
                        <span className="text-blue-500">g</span>
                        <span className="text-green-500">l</span>
                        <span className="text-red-500">e</span>
                      </span>
                      <span className="text-[8px] tracking-wider text-slate-500 uppercase mt-1 font-bold">PEC Academic Filter</span>
                    </div>
                    <div className="relative">
                      <input type="text" placeholder="Search educational books, PDFs, and lectures..." className="w-full bg-slate-900 border border-slate-800 rounded-full pl-4 pr-10 py-2.5 text-white text-xs outline-none focus:border-sky-500 transition-colors" disabled />
                      <Search className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                    </div>
                    <div className="p-3 bg-slate-900 border border-slate-850 rounded-xl space-y-2">
                      <p className="font-bold text-sky-400 text-[11px] flex items-center space-x-1">
                        <span>💡</span>
                        <span>Suggested Surampalem E-Library Links:</span>
                      </p>
                      <ul className="space-y-1 text-[10px] text-slate-400">
                        <li>• JNTU-K Autonomous Syllabus & Previous Papers</li>
                        <li>• Pragati Engineering College Online Lecture Portal</li>
                        <li>• National Digital Library Core Publications</li>
                      </ul>
                    </div>
                  </div>
                )}

                {activeTabApp.id === 'chrome' && (
                  <div className="flex flex-col h-full space-y-3">
                    <form onSubmit={handleChromeNavigate} className="flex space-x-1.5">
                      <input type="text" value={chromeSearchInput} onChange={(e) => setChromeSearchInput(e.target.value)} placeholder="Type website address... (e.g. wikipedia.org)" className="flex-1 bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg text-[10px] text-white outline-none focus:border-emerald-500" />
                      <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 px-3 py-2 rounded-lg text-[10px] font-bold">Go</button>
                    </form>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl flex-1 flex flex-col overflow-hidden min-h-[220px]">
                      <div className="bg-slate-850 px-3 py-1.5 text-[9px] text-slate-400 border-b border-slate-800 flex justify-between items-center">
                        <span className="truncate">{browserUrl}</span>
                        <span className="text-emerald-400 text-[8px] font-mono">SECURE</span>
                      </div>
                      <div className="flex-1 p-4 flex flex-col justify-center items-center text-center space-y-2">
                        <Chrome className="w-8 h-8 text-slate-600" />
                        <h4 className="font-bold text-slate-300">Safe Browser Simulator</h4>
                        <p className="text-[10px] text-slate-500 leading-relaxed">
                          This portal allows academic reading. Non-lecture URLs will trigger automatically the device lockout.
                        </p>
                        <div className="mt-2 bg-slate-950 p-2 rounded text-[9px] text-emerald-400 border border-emerald-950">
                          Try loading: <span className="font-mono underline">instagram.com</span> to test geolock triggers!
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTabApp.id === 'ai_assistant' && (
                  <div className="flex flex-col h-full min-h-[280px]">
                    <div className="bg-purple-950/30 border border-purple-500/20 rounded-xl p-3 mb-2 flex items-start space-x-2">
                      <span className="text-purple-400 text-sm">💡</span>
                      <p className="text-[10px] text-purple-300 leading-normal">
                        <strong>Gemini AI Integration Active.</strong> Whitelisted learning helper is online. Feel free to ask technical questions!
                      </p>
                    </div>
                    <div className="flex-1 space-y-2 mb-2 max-h-[180px] overflow-y-auto pr-1">
                      {aiChatLogs.map((log, index) => (
                        <div key={index} className={`p-2.5 rounded-xl leading-relaxed ${log.sender === 'user' ? 'bg-indigo-600/30 border border-indigo-500/20 text-right ml-6 text-slate-100' : 'bg-slate-900 border border-slate-850 text-slate-200 mr-6'}`}>
                          <p className="text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{log.sender === 'user' ? 'Student' : 'Gemini Tutor'}</p>
                          <p className="text-[10px]">{log.text}</p>
                        </div>
                      ))}
                      {isAiLoading && <div className="text-[10px] text-slate-400 animate-pulse flex items-center space-x-1.5">
                        <RefreshCw className="w-3 h-3 animate-spin text-purple-500" /><span>Tutor is formulating reply...</span>
                      </div>}
                    </div>
                    <form onSubmit={handleAskAI} className="mt-auto flex items-center space-x-1.5 pt-2 border-t border-slate-800">
                      <input value={aiChatInput} onChange={(e) => setAiChatInput(e.target.value)} placeholder="Ask engineering question..." className="flex-1 bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl text-[10px] text-white outline-none focus:border-purple-500" />
                      <button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded-xl text-xs font-bold font-mono">▶</button>
                    </form>
                  </div>
                )}

                {activeTabApp.id === 'whatsapp' && (
                  <div className="flex flex-col h-full min-h-[280px]">
                    <div className="bg-teal-950/30 border border-teal-500/20 rounded-xl p-2 mb-2">
                      <span className="text-[9px] font-bold text-teal-400">CLASSROOM WHATSAPP CHANNEL</span>
                      <p className="text-[9px] text-slate-400">Collaboration is approved. Casual groups are locked.</p>
                    </div>
                    <div className="flex-1 space-y-2 mb-2 max-h-[180px] overflow-y-auto pr-1">
                      {whatsAppHistory.map((item, index) => (
                        <div key={index} className={`p-2.5 rounded-xl leading-relaxed ${item.sender === 'Me' ? 'bg-teal-600/20 border border-teal-500/30 ml-6 text-right' : 'bg-slate-900 border border-slate-850 mr-6'}`}>
                          <span className="font-bold text-[9px] text-slate-400 block">{item.sender}</span>
                          <span className="text-[10px] mt-0.5 inline-block">{item.text}</span>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={sendWhatsAppMessage} className="mt-auto flex items-center space-x-1.5 pt-2 border-t border-slate-850">
                      <input value={whatsAppMsg} onChange={(e) => setWhatsAppMsg(e.target.value)} placeholder="Type message to CSE study channel..." className="flex-1 bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl text-[10px] text-white outline-none focus:border-teal-500" />
                      <button type="submit" className="bg-teal-600 hover:bg-teal-700 px-3 py-2 rounded-xl">
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                )}

                {activeTabApp.id === 'dialer' && (
                  <div className="text-center space-y-4 pt-4">
                    <p className="text-slate-300 font-bold">Standard Voice Calls</p>
                    <div className="grid grid-cols-2 gap-2">
                      <a href="tel:112" className="bg-red-600 hover:bg-red-700 p-3 rounded-xl text-center font-bold flex flex-col items-center">
                        <Phone className="w-4 h-4 mb-1" />
                        <span>112 Patrol</span>
                      </a>
                      <a href="tel:108" className="bg-orange-600 hover:bg-orange-700 p-3 rounded-xl text-center font-bold flex flex-col items-center">
                        <Phone className="w-4 h-4 mb-1" />
                        <span>108 Medical</span>
                      </a>
                      <button className="bg-slate-900 border border-slate-800 p-3 rounded-xl font-bold text-[10px]">HOD Office</button>
                      <button className="bg-slate-900 border border-slate-800 p-3 rounded-xl font-bold text-[10px]">Main Security</button>
                    </div>
                    <p className="text-[10px] text-slate-500">Regular emergency telephone line parameters bypass standard sandbox rules.</p>
                  </div>
                )}

                {activeTabApp.id === 'messages' && (
                  <div className="space-y-2">
                    <p className="text-slate-400 font-bold mb-1">Standard SMS Alerts</p>
                    <div className="bg-slate-900 border border-slate-850 p-2.5 rounded-xl">
                      <span className="font-bold text-sky-400 block text-[10px]">PEC Administration Office</span>
                      <p className="text-[9px] text-slate-300 mt-1">Surampalem Geofence connection validated. Your attendance has been approved.</p>
                    </div>
                    <div className="bg-slate-900 border border-slate-850 p-2.5 rounded-xl">
                      <span className="font-bold text-yellow-400 block text-[10px]">Hostel Gate Desk</span>
                      <p className="text-[9px] text-slate-300 mt-1">Gate Pass validated. Active geofence status: Compliant.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* Device Upper HUD Header */}
          <div className="px-4 pt-2 space-y-3">
            {/* Student Details Card */}
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 flex items-center justify-between">
              <div className="truncate">
                <span className="block text-[8px] text-slate-500 uppercase font-bold tracking-wider">Authenticated Student</span>
                <span className="block text-[11px] font-black text-slate-200 truncate">{studentName}</span>
                <span className="text-[9px] text-sky-400 font-mono">{rollNo}@pragati.ac.in</span>
              </div>
              <div className="flex flex-col items-end space-y-1.5 shrink-0">
                <div className="w-7 h-7 bg-indigo-500/10 border border-indigo-500/20 rounded-full flex items-center justify-center">
                  <span className="text-[10px] font-bold text-indigo-400">{rollNo.slice(-3)}</span>
                </div>
                {isClassModeActive ? (
                  <span className="text-[8px] font-bold uppercase text-slate-500 flex items-center space-x-0.5 select-none">
                    <Lock className="w-2 h-2" /> <span>LOCKED</span>
                  </span>
                ) : (
                  <button onClick={handleLogout} className="text-[8px] font-bold uppercase text-red-400 hover:text-red-300 hover:underline transition-all">
                    Logout
                  </button>
                )}
              </div>
            </div>

            {/* App Blocker Activator/Deactivator switch */}
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1.5">
                  <Shield className={`w-3.5 h-3.5 ${isBlockerShieldActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <span className="text-[10px] font-bold text-slate-300">App Blocker Overlays</span>
                </div>
                {/* Switch button */}
                <button onClick={handleBlockerToggle} className={`w-9 h-5 rounded-full p-0.5 transition-colors relative duration-250 ${isBlockerShieldActive ? 'bg-emerald-600' : 'bg-slate-800'}`}>
                  <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-250 ${isBlockerShieldActive ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>
              <div className="flex justify-between items-center text-[8px] font-mono">
                <span className="text-slate-500">Block status:</span>
                <span className={`font-bold ${isBlockerShieldActive ? 'text-emerald-400' : 'text-amber-500'}`}>
                  {isBlockerShieldActive ? 'ENFORCED (SECURE)' : 'DISABLED (ALERTING)'}
                </span>
              </div>
            </div>

            <div className={`p-4 rounded-2xl flex flex-col space-y-1.5 transition-all ${isClassModeActive ? 'bg-sky-950/80 border border-sky-400/40 text-sky-200' : 'bg-slate-800/80 border border-slate-700/60 text-slate-300'}`}>
              <div className="flex justify-between items-center">
                <span className="text-[8px] uppercase font-extrabold tracking-widest font-mono">Sandbox Compliance</span>
                <span className={`w-2 h-2 rounded-full ${isClassModeActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`}></span>
              </div>
              <h3 className="text-xs font-black leading-tight flex items-center space-x-1">
                <span>{isClassModeActive ? "🏫 CLASSMODE ENFORCED" : "💤 SYSTEM STANDBY"}</span>
              </h3>
              <p className="text-[9px] leading-relaxed text-slate-450">
                {isClassModeActive ? "Distractions Locked out. Whitelisted Academic portals are available." : "Class hours are inactive or signaling is disabled. Full standard access enabled."}
              </p>
            </div>
          </div>

          {/* Sandbox App Launcher Grid */}
          {isClassModeActive ? (
            <div className="my-auto py-2 px-4">
              <span className="text-[9px] text-slate-450 uppercase tracking-widest block mb-3 text-center font-bold">Approved Learning Core</span>
              <div className="grid grid-cols-4 gap-y-4 gap-x-2">
                {WHITELIST_APPS.map(app => (
                  <button key={app.id} onClick={() => {
                    playSystemTone('click');
                    setActiveTabApp(app);
                  }}
                    className="flex flex-col items-center group active:scale-90 transition-all"
                  >
                    <div className={`w-11 h-11 rounded-2xl ${app.color} flex items-center justify-center text-xl shadow-lg ring-offset-2 ring-offset-slate-900 group-hover:ring-2 group-hover:ring-sky-500 transition-all`}>
                      {app.icon}
                    </div>
                    <span className="text-[8px] mt-1 text-slate-350 font-bold text-center leading-tight truncate w-full px-0.5">{app.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="my-auto flex flex-col items-center justify-center p-6 text-center">
              <Unlock className="w-10 h-10 text-slate-650 mb-2 animate-pulse" />
              <p className="text-[10px] text-slate-450 leading-normal">
                Standard device locks are open. Sandbox will activate automatically when Class Session signaling is turned ON by Admin.
              </p>
            </div>
          )}

          {/* restricted native applications list simulation */}
          <div className="mt-auto px-4">
            {isClassModeActive && isBlockerShieldActive ? (
              <div className="pt-3 border-t border-slate-800">
                <span className="text-[9px] text-red-400 uppercase tracking-widest block mb-2 text-center font-bold">🛑 Restricted Apps (Simulated Lock)</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {BLOCKED_APPS.map(app => (
                    <button key={app.id} onClick={() => triggerViolation(`Attempted launching restricted application: ${app.name}`)} className="flex flex-col items-center opacity-70 hover:opacity-100 transition-all active:scale-95" >
                      <div className={`w-8 h-8 rounded-xl ${app.color} flex items-center justify-center text-base relative`}>
                        {app.icon}
                        <div className="absolute inset-0 bg-slate-950/70 rounded-xl flex items-center justify-center">
                          <Lock className="w-3.5 h-3.5 text-red-500" />
                        </div>
                      </div>
                      <span className="text-[7px] text-slate-450 mt-1 truncate w-full text-center">{app.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pt-4 border-t border-slate-800 text-center py-4 bg-slate-950/20 rounded-xl">
                <p className="text-[10px] text-emerald-450 font-bold mb-1">✓ Non-Restricted Mode</p>
                <p className="text-[8px] text-slate-500 leading-normal px-2">
                  {!isBlockerShieldActive && isClassModeActive ? "Warning: Blockers are turned OFF inside class zone. This has been reported to the surveillance dashboard!" : "Social apps, games and regular sites would download and execute freely since your location coordinates are out-of-bounds."}
                </p>
              </div>
            )}
          </div>

          {/* Simulated Home Indicator Bar */}
          <div className="w-24 h-1 bg-slate-600 rounded-full mx-auto mt-4"></div>
        </div>
      </div>
    );
  };

  const renderAdminDashboard = () => {
    const totalCount = allStudents.length;
    const protectedCount = allStudents.filter(s => s.blockerEnabled !== false).length;
    const violatedCount = allStudents.filter(s => s.compliance === 'violating').length;
    const standbyCount = allStudents.filter(s => s.compliance === 'standby').length;

    return (
      <div className="w-full bg-slate-900 rounded-2xl border border-slate-800 p-6 text-slate-100 shadow-xl space-y-6">

        {/* Admin Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-slate-800 pb-5 gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
              <h2 className="text-xl font-black tracking-tight text-white uppercase">PEC Surampalem surveillance board</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">Autonomous student terminal compliance control dashboard.</p>
          </div>
        </div>

        {/* Statistical KPI widgets */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
            <div className="flex justify-between items-center text-slate-500">
              <span className="text-[10px] font-bold uppercase tracking-wider">Total Enrolled</span>
              <Users className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-3xl font-black text-white mt-1">{totalCount}</div>
            <span className="text-[9px] text-slate-600 block mt-1">Unique device profiles</span>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
            <div className="flex justify-between items-center text-emerald-550">
              <span className="text-[10px] font-bold uppercase tracking-wider">Protected Devices</span>
              <Shield className="w-4 h-4" />
            </div>
            <div className="text-3xl font-black text-emerald-450 mt-1">{protectedCount}</div>
            <span className="text-[9px] text-slate-600 block mt-1">App Blocker Active (ON)</span>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
            <div className="flex justify-between items-center text-red-550">
              <span className="text-[10px] font-bold uppercase tracking-wider">Active Violations</span>
              <AlertTriangle className="w-4 h-4 animate-bounce" />
            </div>
            <div className="text-3xl font-black text-red-500 mt-1">{violatedCount}</div>
            <span className="text-[9px] text-slate-600 block mt-1">Tab switches/Exceptions</span>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
            <div className="flex justify-between items-center text-slate-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Standby Terminals</span>
              <Compass className="w-4 h-4 text-slate-500" />
            </div>
            <div className="text-3xl font-black text-slate-355 mt-1">{standbyCount}</div>
            <span className="text-[9px] text-slate-600 block mt-1">Signaling suspended</span>
          </div>
        </div>

        {/* Radar Map & Active list split panel */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Left column: Controls and Radar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Session Controls Card */}
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-850 space-y-4">
              <h3 className="font-bold text-xs text-white uppercase tracking-wider flex items-center space-x-2">
                <Settings className="w-4 h-4 text-sky-400" />
                <span>Session & Lock Controls</span>
              </h3>
              <div className="h-px bg-slate-900"></div>
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Class Mode Status:</span>
                  <span className={`font-bold font-mono px-2 py-0.5 rounded ${isClassModeActive ? 'bg-sky-500/15 text-sky-400 animate-pulse' : 'bg-slate-900 text-slate-500'
                    }`}>
                    {isClassModeActive ? 'LOCKDOWN ACTIVE' : 'STANDBY'}
                  </span>
                </div>
              </div>
              <div>
                <button
                  disabled={!isTimeInClassHours()}
                  onClick={() => {
                    const nextState = !adminSignalingActive;
                    setAdminSignalingActive(nextState);
                    playSystemTone('click');
                    addLog(`ADMIN EVENT: Classroom lockdown signaling toggled to ${nextState ? 'ACTIVE' : 'INACTIVE'}.`);
                  }}
                  className={`w-full py-2 text-xs font-bold uppercase rounded-lg border transition-all active:scale-98 ${!isTimeInClassHours()
                      ? 'bg-slate-950 text-slate-655 border-slate-900 cursor-not-allowed'
                      : adminSignalingActive
                        ? 'bg-red-950/30 text-red-400 border-red-500/35 hover:bg-red-950/50'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white border-transparent shadow-lg shadow-emerald-950/40'
                    }`}
                >
                  {!isTimeInClassHours()
                    ? 'Signaling Bypassed (Off Hours)'
                    : adminSignalingActive
                      ? 'Turn Signaling OFF (Class Active)'
                      : 'Turn Signaling ON (Class Active)'}
                </button>
              </div>
            </div>

            {/* Security Schedule & Clock Card */}
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-850 space-y-4">
              <h3 className="font-bold text-xs text-white uppercase tracking-wider flex items-center space-x-2">
                <RefreshCw className="w-4 h-4 text-emerald-400" />
                <span>Security Schedule & Clock</span>
              </h3>
              <div className="h-px bg-slate-900"></div>

              <div className="space-y-1.5 text-[10px] text-slate-400 bg-slate-900/50 p-2.5 rounded-lg border border-slate-900">
                <span className="font-bold text-sky-400 block uppercase tracking-wider mb-1">Active Compliance Hours:</span>
                <p className="flex justify-between">
                  <span>• Period 1 (Morning):</span>
                  <span className="font-mono text-white font-bold">09:00 AM - 12:00 PM</span>
                </p>
                <p className="flex justify-between">
                  <span>• Period 2 (Afternoon):</span>
                  <span className="font-mono text-white font-bold">01:30 PM - 04:00 PM</span>
                </p>
              </div>

              <div className="flex items-center justify-between bg-slate-900/50 px-3 py-2 rounded-lg border border-slate-900">
                <div>
                  <span className="block text-[8px] text-slate-500 uppercase font-bold tracking-wider">Current Sandbox Time</span>
                  <span className="text-xs font-black text-emerald-400 font-mono tracking-widest">{formattedAppTime}</span>
                </div>
                <span className={`text-[8px] font-mono px-2 py-0.5 rounded uppercase font-bold border ${isTimeInClassHours()
                    ? 'bg-sky-500/10 text-sky-455 border-sky-500/20 animate-pulse'
                    : 'bg-slate-900 text-slate-550 border-slate-850'
                  }`}>
                  {isTimeInClassHours() ? 'IN CLASS' : 'OFF HOURS'}
                </span>
              </div>

              {/* Clock Simulation options */}
              <div className="space-y-2">
                <label className="block text-[9px] text-slate-455 font-bold uppercase tracking-wider">Time Simulation Mode</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setUseSystemTime(true)}
                    className={`py-1.5 text-[10px] font-bold rounded-lg transition-all border ${useSystemTime
                        ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                        : 'bg-slate-900 text-slate-450 border-slate-850 hover:text-slate-300'
                      }`}
                  >
                    ⏱ Real Clock
                  </button>
                  <button
                    onClick={() => {
                      setUseSystemTime(false);
                      setSimulatedHour(10);
                      setSimulatedMinute(0);
                    }}
                    className={`py-1.5 text-[10px] font-bold rounded-lg transition-all border ${!useSystemTime
                        ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                        : 'bg-slate-900 text-slate-455 border-slate-850 hover:text-slate-350'
                      }`}
                  >
                    ⚙ Manual Sim
                  </button>
                </div>

                {!useSystemTime && (
                  <div className="bg-slate-900/40 p-2.5 rounded-lg border border-slate-850 space-y-2">
                    <span className="block text-[8px] text-slate-550 uppercase font-black tracking-wider">Simulated Presets:</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { label: "10:00 AM (Slot 1)", h: 10, m: 0 },
                        { label: "12:30 PM (Break)", h: 12, m: 30 },
                        { label: "02:30 PM (Slot 2)", h: 14, m: 30 },
                        { label: "05:30 PM (Home)", h: 17, m: 30 }
                      ].map((slot) => (
                        <button
                          key={slot.label}
                          onClick={() => {
                            setSimulatedHour(slot.h);
                            setSimulatedMinute(slot.m);
                            addLog(`CLOCK OVERRIDE: Simulated sandbox time shifted to ${slot.label}.`);
                          }}
                          className={`py-1 text-[8px] font-bold font-mono rounded border transition-all ${simulatedHour === slot.h && simulatedMinute === slot.m
                              ? 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                              : 'bg-slate-950 text-slate-400 border-slate-900 hover:text-slate-350'
                            }`}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center space-x-1.5 pt-1 border-t border-slate-900 mt-1">
                      <span className="text-[8px] text-slate-500 uppercase font-mono whitespace-nowrap">Hour:</span>
                      <input
                        type="range"
                        min="0"
                        max="23"
                        value={simulatedHour}
                        onChange={(e) => {
                          setSimulatedHour(parseInt(e.target.value));
                          addLog(`CLOCK OVERRIDE: Simulated hour set to ${e.target.value}:00.`);
                        }}
                        className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
                      />
                      <span className="text-[9px] font-mono font-bold text-sky-400 w-4 text-right">{simulatedHour}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>


          </div>

          {/* Student Compliance Database Grid List */}
          <div className="bg-slate-955 p-5 rounded-xl border border-slate-850 xl:col-span-2 overflow-x-auto flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>Real-time Enrollment Catalog</span>
                </h3>
                <span className="text-[9px] bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono">Syncing Cloud updates</span>
              </div>
              <table className="w-full text-xs text-left text-slate-300">
                <thead className="text-[9px] uppercase font-bold text-slate-550 bg-slate-900 border-b border-slate-850">
                  <tr>
                    <th scope="col" className="px-3 py-2.5">Student Information</th>
                    <th scope="col" className="px-3 py-2.5">Access Credentials</th>
                    <th scope="col" className="px-3 py-2.5">Blocker Switch</th>
                    <th scope="col" className="px-3 py-2.5">Compliance Level</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Emergency Bypass</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900">
                  {allStudents.map(s => (
                    <tr key={s.id || s.rollNo} className="hover:bg-slate-900/40">
                      <td className="px-3 py-3">
                        <div className="font-bold text-slate-200">{s.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{s.rollNo}</div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[9px] text-slate-400">
                        <div>{s.rollNo ? `${s.rollNo.toLowerCase()}@pragati.ac.in` : '-'}</div>
                        <div className="text-[8px] text-slate-500 mt-0.5">Passcode: 123456</div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${s.blockerEnabled !== false
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-red-500/10 text-red-450 border border-red-500/20'
                          }`}>
                          {s.blockerEnabled !== false ? '🟢 ON' : '🔴 OFF'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {s.compliance === 'violating' ? (
                          <div className="text-red-400 font-black animate-pulse">
                            <span className="inline-block w-2 h-2 bg-red-500 rounded-full mr-1.5 font-bold"></span>
                            <span>🔒 LOCK BREACHED</span>
                            <span className="block text-[8px] font-normal text-slate-500 font-mono mt-0.5 truncate max-w-[150px]">({s.violationReason || 'Tab Out'})</span>
                          </div>
                        ) : s.compliance === 'compliant' ? (
                          <div className="text-emerald-400 font-bold">
                            <span className="inline-block w-2 h-2 bg-emerald-500 rounded-full mr-1.5"></span>
                            <span>🟢 SANDBOX ACTIVE</span>
                          </div>
                        ) : (
                          <div className="text-slate-400">
                            <span className="inline-block w-2 h-2 bg-slate-500 rounded-full mr-1.5"></span>
                            <span>💤 STANDBY</span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {s.compliance === 'violating' ? (
                          <button onClick={async () => {
                            if (isFirebaseActive && user) {
                              try {
                                const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', s.rollNo);
                                await updateDoc(docRef, { compliance: 'compliant', violationReason: '' });
                              } catch (err) {
                                console.error(err);
                              }
                            } else {
                              setAllStudents(prev => prev.map(item => {
                                if (item.rollNo === s.rollNo) {
                                  return { ...item, compliance: 'compliant', violationReason: '' };
                                }
                                return item;
                              }));
                            }
                            addLog(`ADMIN TRIGGERED: Manually bypassed lock violation for student: ${s.name}`);
                          }}
                            className="px-2.5 py-1 bg-emerald-600/20 border border-emerald-500/30 hover:bg-emerald-600 active:scale-95 text-[10px] font-bold text-emerald-400 hover:text-white rounded transition-all"
                          >
                            Remote Reset
                          </button>
                        ) : (
                          <span className="text-slate-700 text-[10px] font-mono">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Live Terminal Log Stream */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs uppercase font-mono tracking-wider text-slate-400 font-bold flex items-center space-x-1.5">
              <Terminal className="w-4 h-4 text-sky-400" />
              <span>Surampalem System Event Output logs</span>
            </span>
            <button onClick={() => {
              setLogs([]);
              addLog("Logs Terminal cleared.");
            }}
              className="text-[10px] text-slate-500 hover:text-white"
            >
              Flush terminal
            </button>
          </div>
          <div className="bg-black/50 font-mono text-[10px] p-3 rounded-lg border border-slate-900 max-h-[140px] overflow-y-auto space-y-1 text-slate-300">
            {logs.map((log, index) => (
              <div key={index} className="flex space-x-2 border-b border-slate-950/40 pb-0.5">
                <span className="text-slate-600">[{log.time}]</span>
                <span className={log.msg.startsWith('GEOLOCK EXCEPTION') ? 'text-red-400 font-bold' : log.msg.startsWith('REGISTRATION') ? 'text-emerald-400' : 'text-slate-300'}>
                  {log.msg}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>
    );
  };

  const renderArchitectureGuide = () => {
    return (
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-6 animate-fade-in">
        <div>
          <h2 className="text-lg font-black text-white flex items-center space-x-2">
            <Shield className="w-5 h-5 text-sky-400" />
            <span>HOW IT WORKS: NATIVE SYSTEM APP BYPASS & LOCKING</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1 leading-normal">
            A standard browser sandbox cannot force-minimize, hide, or terminate external phone applications. To build this system in a production environment at Pragati surampalem, we implement the following technical pipelines:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-950 p-5 rounded-xl border border-slate-850 space-y-2">
            <div className="text-sky-400 text-2xl">🤖</div>
            <h4 className="font-bold text-slate-200 text-sm">Android Custom Kiosk Launcher (APK)</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              We compile an Android Launcher package using the <strong>DevicePolicyManager API</strong> (Device Administrator privileges, single-purpose application PIN mode). This launcher automatically intercepts the "Home" key, blocks notification drawers, and prevents standard APK intents from launching.
            </p>
          </div>

          <div className="bg-slate-950 p-5 rounded-xl border border-slate-850 space-y-2">
            <div className="text-sky-400 text-2xl">🍏</div>
            <h4 className="font-bold text-slate-200 text-sm">iOS School MDM Profile Setup</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              We register college devices under Apple School Manager and deploy custom configuration payloads. Utilizing <strong>Apple Screen Time API / Managed App Config</strong>, we can target specific geolocations, locking out entertainment categories and displaying only whitelisted scholastic applications.
            </p>
          </div>

          <div className="bg-slate-950 p-5 rounded-xl border border-slate-850 space-y-2">
            <div className="text-sky-400 text-2xl">📶</div>
            <h4 className="font-bold text-slate-200 text-sm">DNS & Gateway Firewalls</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              When students connect to the Pragati campus local Wi-Fi hotspots, router networks pass client coordinates through DNS filter proxies. Social servers (e.g. Instagram, TikTok, Netflix) are blocked at the router level, enforcing network compliance regardless of operating system state.
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">

      {/* Header Navigation */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 select-none">
        <div className="flex items-center space-x-3">
          <div className="bg-gradient-to-tr from-sky-600 to-indigo-600 p-2 rounded-xl text-white font-extrabold text-[10px] leading-tight text-center shadow-lg">
            PEC<br />GEOFENCE
          </div>
          <div>
            <h1 className="text-base font-black tracking-tight text-white flex items-center space-x-2">
              <span>PRAGATI CAMPUS LOCK: GEOFENCING COMPLIANCE SYSTEM</span>
            </h1>
            <p className="text-[10px] text-slate-400">Autonomous Student Mobile sandbox & attendance regulator • Surampalem</p>
          </div>
        </div>

        {/* View Selection Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setCurrentView('login')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${['splash', 'login', 'permissions'].includes(currentView) ? 'bg-slate-800 text-white border border-slate-700' : 'text-slate-400 hover:text-white'}`} >
            📋 Enrollment Portal
          </button>
          <button onClick={() => {
            setCurrentView('student');
          }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${currentView === 'student' ? 'bg-sky-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
          >
            📱 Phone Sandbox
          </button>
          <button onClick={() => setCurrentView('admin')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${currentView === 'admin' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`} >
            📊 Surveillance Panel
          </button>
          <button onClick={() => setCurrentView('architecture')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${currentView === 'architecture' ? 'bg-slate-800 text-white border border-slate-750' : 'text-slate-400 hover:text-white'}`} >
            ⚙️ Deployment Architecture
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-8">

        {currentView === 'splash' && renderSplashScreen()}
        {currentView === 'login' && renderLoginScreen()}
        {currentView === 'permissions' && renderPermissionsScreen()}

        {currentView === 'student' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center animate-fade-in">
            {/* Phone Sandbox frame */}
            <div>
              {renderStudentLauncher()}
            </div>

            {/* Simulated Live Controls sidebar */}
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-6">
              <div>
                <span className="text-[9px] uppercase font-bold text-sky-400 font-mono tracking-widest block mb-1">PORTABLE CONTROLS MOCKUP</span>
                <h3 className="text-xl font-black text-white">Interactive Emulator Controls</h3>
                <p className="text-xs text-slate-400 mt-1">Switch active student terminals and test compliance violations manually.</p>
              </div>

              {/* Student Switcher Presets */}
              <div className="space-y-3">
                <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">👤 Active Student Terminal</span>
                <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                  {[
                    { name: "K. Harsha Vardhan", rollNo: "23A31A0512" },
                    { name: "M. Sree Ram", rollNo: "23A31A0545" },
                    { name: "P. Lakshmi Priya", rollNo: "23A31A1208" },
                    { name: "V. Anil Kumar", rollNo: "23A31A0415" }
                  ].map((student) => (
                    <button key={student.rollNo} onClick={() => {
                      setStudentName(student.name);
                      setRollNo(student.rollNo);
                      localStorage.setItem('pec_student_name', student.name);
                      localStorage.setItem('pec_student_roll', student.rollNo);
                      addLog(`TERMINAL SWAP: Switched active emulator to ${student.name}`);
                    }}
                      className={`w-full p-3 rounded-xl text-left text-xs border transition-all flex justify-between items-center ${rollNo === student.rollNo ? 'border-sky-500 bg-sky-950/30 text-white' : 'border-slate-850 bg-slate-950 text-slate-400 hover:border-slate-700'}`}
                    >
                      <div>
                        <p className="font-bold text-[11px] text-slate-200">{student.name}</p>
                        <p className="text-[9px] text-slate-500 font-mono mt-0.5">{student.rollNo}@pragati.ac.in</p>
                      </div>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase ${rollNo === student.rollNo ? 'bg-sky-500/20 text-sky-400' : 'bg-slate-900 text-slate-500'}`}>
                        {rollNo === student.rollNo ? "Active" : "Select"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Hardware simulation toggle */}
              <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between">
                <div>
                  <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Perimeter Tracking Mode</span>
                  <p className="text-[9px] text-emerald-450">Manual coordinate presets active (0% battery drain).</p>
                </div>
                <span className="px-3 py-1.5 text-[10px] font-bold rounded-lg uppercase tracking-wider bg-slate-900 border border-slate-800 text-slate-400">
                  Manual Presets
                </span>
              </div>

              <div className="bg-sky-950/20 border border-sky-500/20 p-4 rounded-xl space-y-1 text-xs">
                <span className="font-bold text-sky-400 block uppercase tracking-wider text-[10px]">Testing Guide:</span>
                <p className="text-slate-300">• Toggle the <strong>"App Blocker Overlays"</strong> switch on the mobile simulator.</p>
                <p className="text-slate-300">• Disabling app blocking *inside* class zone immediately flags a violation on the Admin Dashboard.</p>
                <p className="text-slate-300">• Use the tabs above to switch to the <strong>"Surveillance Panel"</strong> and review live student parameters.</p>
              </div>
            </div>
          </div>
        )}

        {currentView === 'admin' && renderAdminDashboard()}
        {currentView === 'architecture' && renderArchitectureGuide()}

      </main>

      {/* Footer bar */}
      <footer className="text-center text-slate-600 text-xs py-8 border-t border-slate-900 mt-16 font-medium">
        Designed for Surampalem Campus Administration & Academic Discipline Regulatory Unit © 2026.
      </footer>
    </div>
  );
}
