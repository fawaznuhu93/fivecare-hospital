import { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import html2canvas from 'html2canvas';

// FIX: Use Vercel Environment Variable in production, fallback to localhost in development
const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

// ==========================================
// 1. LOGIN PAGE
// ==========================================
function Login({ setAuth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('fivecare_token', data.access_token);
        localStorage.setItem('fivecare_user', JSON.stringify(data.user));
        setAuth(data.user);
        navigate(data.user.role === 'nurse' ? '/nurse' : '/doctor');
      } else {
        setError(data.detail || "Login failed");
      }
    } catch (err) { setError("Server connection failed"); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0A192F] p-4 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-[#00A8A8]/10 blur-[100px] rounded-full"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-[#D4AF37]/10 blur-[100px] rounded-full"></div>

      <div className="relative z-10 bg-white/95 backdrop-blur-xl p-8 md:p-12 rounded-3xl shadow-2xl w-full max-w-md border border-white/20">
        <div className="flex flex-col items-center mb-10">
          <div className="bg-white p-4 rounded-2xl shadow-sm mb-4">
            <img src="/logo.png" alt="FiveCare" className="w-48 md:w-56 object-contain" />
          </div>
          <h1 className="text-3xl font-black text-[#0A192F] tracking-tight">Staff Portal</h1>
          <p className="text-slate-500 font-medium text-sm mt-1">Your Health. Our Priority.</p>
        </div>
        
        {error && <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-6 text-center text-sm font-bold border border-red-100">{error}</div>}
        
        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Staff Email</label>
            <input type="email" required className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#00A8A8] outline-none transition bg-slate-50 focus:bg-white"
              placeholder="frontdesk@gmail.com or doctor@gmail.com"
              value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Password</label>
            <input type="password" required className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#00A8A8] outline-none transition bg-slate-50 focus:bg-white"
              placeholder="password123"
              value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <button type="submit" disabled={loading} className="w-full bg-[#00A8A8] text-white font-black py-4 rounded-xl hover:bg-[#008F8F] transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-xl shadow-[#00A8A8]/30 mt-4 uppercase tracking-wider">
            {loading ? 'Authenticating...' : 'Secure Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 2. FRONT DESK DASHBOARD
// ==========================================
function NurseDashboard({ user, onLogout }) {
  const [formData, setFormData] = useState({ first_name: '', last_name: '', gender: 'Male', dob: '' });
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCard, setSelectedCard] = useState(null);
  const [loading, setLoading] = useState(false);
  const cardRef = useRef();

  const calculateAge = (dob) => {
    if (!dob) return '';
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
    return age;
  };

  const fetchPatients = async () => {
    const res = await fetch(`${API_URL}/api/patients`);
    setPatients(await res.json());
  };

  useEffect(() => { fetchPatients(); }, []);

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/patients`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setFormData({ first_name: '', last_name: '', gender: 'Male', dob: '' });
        fetchPatients();
      }
    } catch (err) { alert("Server error"); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("WARNING: Are you sure you want to completely delete this patient and all their medical records? This cannot be undone.")) return;
    await fetch(`${API_URL}/api/patients/${id}`, { method: 'DELETE' });
    fetchPatients();
  };

  const handleBookDoctor = async (patientId) => {
    try {
      await fetch(`${API_URL}/api/bookings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: patientId })
      });
      alert("Patient successfully booked with Dr. AbdulMalik. They are now in the waiting room.");
    } catch (err) { alert("Failed to book"); }
  };

  const downloadCard = async () => {
    if (!cardRef.current) return;
    const canvas = await html2canvas(cardRef.current, { scale: 3, backgroundColor: '#ffffff' }); 
    const link = document.createElement('a');
    link.download = `FiveCare_Card_${selectedCard.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const filteredPatients = patients.filter(p => 
    p.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
    `${p.first_name} ${p.last_name}`.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans">
      {/* CARD MODAL */}
      {selectedCard && (
        <div className="fixed inset-0 bg-[#0A192F]/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="flex flex-col items-center animate-fade-in w-full max-w-xl">
            
            {/* THE CLASSIC CLINIC CARD */}
            <div ref={cardRef} className="bg-white rounded-2xl shadow-2xl overflow-hidden w-full flex flex-row relative border border-slate-200">
              
              {/* Left Accent Strip */}
              <div className="w-3 md:w-4 bg-gradient-to-b from-[#0A192F] to-[#00A8A8] flex-shrink-0"></div>
              
              {/* Main Card Body */}
              <div className="flex-1 p-5 md:p-8 relative overflow-hidden bg-white">
                {/* Watermark */}
                <img src="/logo.png" alt="bg" className="absolute -right-8 -bottom-8 md:-right-12 md:-bottom-12 w-40 md:w-64 opacity-[0.03] select-none pointer-events-none" />
                
                {/* Header */}
                <div className="flex justify-between items-start mb-4 md:mb-6 border-b border-slate-100 pb-3 md:pb-4">
                  <div className="flex items-center gap-2 md:gap-3">
                    <img src="/logo.png" alt="Logo" className="h-8 md:h-12 object-contain" />
                    <div>
                      <h3 className="font-black text-[#0A192F] text-sm md:text-lg leading-tight uppercase tracking-wider">FiveCare Hospital</h3>
                      <p className="text-[8px] md:text-[10px] text-[#00A8A8] font-bold uppercase tracking-widest mt-0.5">Your Health. Our Priority.</p>
                    </div>
                  </div>
                  <div className="bg-[#0A192F] text-white px-2 md:px-3 py-1 rounded text-[8px] md:text-xs font-black tracking-widest uppercase">
                    Patient
                  </div>
                </div>

                {/* Body */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
                  <div className="sm:col-span-2">
                    <p className="text-[9px] md:text-[10px] text-slate-400 uppercase font-black tracking-widest mb-1">Patient Name</p>
                    <h4 className="text-xl md:text-3xl font-black text-[#0A192F] leading-tight mb-3 md:mb-5">{selectedCard.first_name} {selectedCard.last_name}</h4>
                    
                    <div className="flex flex-wrap gap-x-6 gap-y-3">
                      <div>
                        <p className="text-[9px] md:text-[10px] text-slate-400 uppercase font-black tracking-widest mb-0.5">ID Number</p>
                        <p className="font-black text-[#00A8A8] text-base md:text-xl tracking-wider">{selectedCard.id}</p>
                      </div>
                      <div>
                        <p className="text-[9px] md:text-[10px] text-slate-400 uppercase font-black tracking-widest mb-0.5">Gender</p>
                        <p className="font-bold text-slate-800 text-xs md:text-sm">{selectedCard.gender}</p>
                      </div>
                      <div>
                        <p className="text-[9px] md:text-[10px] text-slate-400 uppercase font-black tracking-widest mb-0.5">Date Issued</p>
                        <p className="font-bold text-slate-800 text-xs md:text-sm">{new Date(selectedCard.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>
                  
                  {/* Photo Placeholder & Barcode */}
                  <div className="flex flex-row sm:flex-col items-center justify-between sm:justify-start gap-3 sm:gap-0">
                    <div className="w-16 h-20 md:w-20 md:h-24 bg-slate-50 rounded-lg border-2 border-slate-200 flex items-center justify-center flex-shrink-0">
                      <svg className="w-8 h-8 md:w-10 md:h-10 text-slate-300" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd"></path></svg>
                    </div>
                    <div className="flex gap-[2px] h-6 md:h-8 items-end mt-2 opacity-60">
                      {[3,1,4,1,5,9,2,6,5,3,5].map((h, i) => <div key={i} className="bg-[#0A192F]" style={{width: '1.5px', height: `${h * 2.5}px`}}></div>)}
                    </div>
                  </div>
                </div>

                {/* Gold Chip */}
                <div className="absolute top-1/2 right-4 md:right-8 transform -translate-y-1/2 hidden sm:block">
                   <div className="w-8 h-6 md:w-10 md:h-8 bg-gradient-to-br from-[#D4AF37] to-[#B8860B] rounded-md opacity-80 border border-yellow-200 shadow-inner flex flex-wrap p-0.5 md:p-1 gap-[1px]">
                     <div className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 border-r border-b border-yellow-600/50"></div>
                     <div className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 border-l border-b border-yellow-600/50"></div>
                   </div>
                </div>
              </div>

              {/* Bottom Gold Strip */}
              <div className="absolute bottom-0 left-0 right-0 h-1.5 md:h-2 bg-[#D4AF37]"></div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="flex flex-col sm:flex-row gap-3 md:gap-4 mt-6 w-full">
              <button onClick={() => setSelectedCard(null)} className="flex-1 bg-white text-slate-700 font-bold py-3 md:py-3.5 rounded-xl shadow-lg border border-slate-200 hover:bg-slate-50 transition text-sm md:text-base order-2 sm:order-1">
                Close Preview
              </button>
              <button onClick={downloadCard} className="flex-1 bg-[#D4AF37] text-[#0A192F] font-black py-3 md:py-3.5 rounded-xl shadow-lg hover:bg-yellow-400 transition flex items-center justify-center gap-2 transform hover:scale-[1.02] text-sm md:text-base order-1 sm:order-2">
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                Download Card
              </button>
            </div>
          </div>
        </div>
      )}

      <nav className="bg-[#0A192F] text-white p-4 flex justify-between items-center px-4 md:px-8 border-b-[3px] border-[#00A8A8] shadow-lg sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="bg-white p-1.5 rounded-lg shadow-inner">
            <img src="/logo.png" alt="Logo" className="h-6 md:h-8 object-contain" />
          </div>
          <h1 className="font-black text-lg md:text-xl text-white tracking-wide">Front Desk</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 hidden sm:block">{user.name}</span>
          <button onClick={onLogout} className="bg-white/10 hover:bg-red-500 px-3 md:px-4 py-1.5 md:py-2 rounded-lg font-bold text-xs transition">Logout</button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto w-full p-4 md:p-8 mt-4 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        
        {/* REGISTRATION FORM */}
        <div className="lg:col-span-1 bg-white p-6 md:p-8 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 h-fit lg:sticky lg:top-24">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 bg-[#00A8A8]/10 rounded-lg flex items-center justify-center text-[#00A8A8]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"></path></svg>
            </div>
            <h2 className="text-xl font-black text-[#0A192F]">New Patient</h2>
          </div>
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">First Name</label>
              <input type="text" required className="w-full border border-slate-200 p-3 rounded-xl focus:ring-2 focus:ring-[#00A8A8] outline-none transition" 
                value={formData.first_name} onChange={e => setFormData({...formData, first_name: e.target.value})} />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Last Name</label>
              <input type="text" required className="w-full border border-slate-200 p-3 rounded-xl focus:ring-2 focus:ring-[#00A8A8] outline-none transition" 
                value={formData.last_name} onChange={e => setFormData({...formData, last_name: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Gender</label>
                <select className="w-full border border-slate-200 p-3 rounded-xl outline-none bg-white focus:ring-2 focus:ring-[#00A8A8] transition" 
                  value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})}>
                  <option>Male</option><option>Female</option><option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Date of Birth</label>
                <input type="date" required className="w-full border border-slate-200 p-3 rounded-xl focus:ring-2 focus:ring-[#00A8A8] outline-none transition text-sm" 
                  value={formData.dob} onChange={e => setFormData({...formData, dob: e.target.value})} />
              </div>
            </div>
            <div className="bg-[#00A8A8]/5 p-4 rounded-xl border border-[#00A8A8]/20 flex justify-between items-center mt-2">
              <p className="text-[10px] font-bold text-[#00A8A8] uppercase tracking-wider">Calculated Age</p>
              <p className="text-xl font-black text-[#0A192F]">{formData.dob ? calculateAge(formData.dob) + ' Yrs' : '--'}</p>
            </div>
            <button type="submit" disabled={loading} className="w-full bg-[#0A192F] text-white font-black py-3.5 rounded-xl hover:bg-slate-800 transition shadow-lg mt-4 uppercase tracking-wider text-sm transform hover:scale-[1.02] active:scale-[0.98]">
              {loading ? 'Registering...' : 'Register Patient'}
            </button>
          </form>
        </div>

        {/* PATIENT DIRECTORY */}
        <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
            <div>
              <h2 className="text-xl md:text-2xl font-black text-[#0A192F]">Patient Directory</h2>
              <p className="text-xs text-slate-500 font-medium mt-1">Manage records and book appointments.</p>
            </div>
            <div className="relative w-full md:w-72">
              <input type="text" placeholder="Search ID or Name..." 
                className="w-full border border-slate-200 p-3 pl-10 rounded-xl focus:ring-2 focus:ring-[#00A8A8] outline-none text-sm transition"
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
              <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-slate-50/80 text-slate-500 text-[10px] uppercase tracking-wider">
                  <th className="p-4 border-b font-black rounded-tl-xl">Card Number</th>
                  <th className="p-4 border-b font-black">Patient Name</th>
                  <th className="p-4 border-b font-black">Age / Gender</th>
                  <th className="p-4 border-b font-black text-right rounded-tr-xl">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPatients.length === 0 ? (
                  <tr><td colSpan="4" className="text-center p-10 text-slate-400 font-bold">No patients found.</td></tr>
                ) : (
                  filteredPatients.map(p => (
                    <tr key={p.id} className="hover:bg-[#F8FAFC] transition border-b border-slate-100 group">
                      <td className="p-4 font-black text-[#00A8A8]">{p.id}</td>
                      <td className="p-4 font-bold text-[#0A192F]">{p.first_name} {p.last_name}</td>
                      <td className="p-4 text-xs font-semibold text-slate-600">{calculateAge(p.dob)} yrs • {p.gender}</td>
                      <td className="p-4 flex justify-end gap-2">
                        <button onClick={() => setSelectedCard(p)} className="px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-200 transition">
                          View Card
                        </button>
                        <button onClick={() => handleBookDoctor(p.id)} className="px-3 py-2 bg-[#D4AF37] text-[#0A192F] rounded-lg text-xs font-bold hover:bg-yellow-400 transition shadow-sm">
                          Book Doctor
                        </button>
                        <button onClick={() => handleDelete(p.id)} className="px-3 py-2 bg-red-50 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition opacity-100 lg:opacity-0 group-hover:opacity-100">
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

      </div>
    </div>
  );
}

// ==========================================
// 3. DOCTOR DASHBOARD
// ==========================================
function DoctorDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState('waiting'); 
  const [bookings, setBookings] = useState([]);
  const [treatedList, setTreatedList] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activePatient, setActivePatient] = useState(null);
  const [records, setRecords] = useState([]);
  
  const [newRecord, setNewRecord] = useState({ complaint: '', diagnosis: '', medication: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [revealedRecordId, setRevealedRecordId] = useState(null);

  const fetchBookings = async () => {
    const res = await fetch(`${API_URL}/api/doctor/bookings`);
    setBookings(await res.json());
  };

  const fetchTreated = async () => {
    const res = await fetch(`${API_URL}/api/doctor/treated`);
    setTreatedList(await res.json());
  };

  useEffect(() => { 
    fetchBookings(); 
    fetchTreated();
  }, []);

  const handleSelectPatient = async (patientId, bookingId = null) => {
    setActivePatient({ patient_id: patientId, booking_id: bookingId });
    const res = await fetch(`${API_URL}/api/records/${patientId}`);
    setRecords(await res.json());
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await fetch(`${API_URL}/api/records`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          ...newRecord, 
          booking_id: activePatient.booking_id, 
          patient_id: activePatient.patient_id, 
          doctor_id: user.id 
        })
      });
      setNewRecord({ complaint: '', diagnosis: '', medication: '' });
      setActivePatient(null);
      fetchBookings();
      fetchTreated();
      alert("Patient attended to and record saved!");
    } catch (err) { alert("Failed to save record"); }
    finally { setIsSaving(false); }
  };

  const filteredTreated = treatedList.filter(t => 
    t.patient_id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans">
      <nav className="bg-[#0A192F] text-white p-4 flex justify-between items-center px-4 md:px-8 border-b-[3px] border-[#00A8A8] shadow-lg sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="bg-white p-1.5 rounded-lg shadow-inner">
            <img src="/logo.png" alt="Logo" className="h-6 md:h-8 object-contain" />
          </div>
          <h1 className="font-black text-lg md:text-xl text-white tracking-wide">Doctor Portal</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 text-cyan-300 hidden sm:block">
            Welcome, {user.name}
          </span>
          <button onClick={onLogout} className="bg-white/10 hover:bg-red-500 px-3 md:px-4 py-1.5 md:py-2 rounded-lg font-bold text-xs transition">Logout</button>
        </div>
      </nav>

      {/* TABS */}
      <div className="bg-white shadow-sm border-b border-slate-200 sticky top-[68px] z-20">
        <div className="max-w-7xl mx-auto w-full px-4 md:px-8 flex gap-8">
          <button onClick={() => {setActiveTab('waiting'); setActivePatient(null);}} className={`py-4 font-black text-xs uppercase tracking-wider border-b-[3px] transition ${activeTab === 'waiting' ? 'border-[#00A8A8] text-[#0A192F]' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
            Waiting Room <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded-full ml-1">{bookings.length}</span>
          </button>
          <button onClick={() => {setActiveTab('history'); setActivePatient(null);}} className={`py-4 font-black text-xs uppercase tracking-wider border-b-[3px] transition ${activeTab === 'history' ? 'border-[#00A8A8] text-[#0A192F]' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
            Patient History
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full p-4 md:p-8 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        
        {/* LEFT SIDEBAR (List) */}
        <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 h-fit lg:sticky lg:top-32">
          {activeTab === 'waiting' ? (
            <>
              <h2 className="text-lg font-black text-[#0A192F] mb-5 flex items-center gap-2">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div> Active Queue
              </h2>
              {bookings.length === 0 ? <p className="text-slate-400 font-bold text-center py-10 text-sm">No patients waiting.</p> : (
                <div className="space-y-3">
                  {bookings.map(b => (
                    <div key={b.booking_id} onClick={() => handleSelectPatient(b.patient_id, b.booking_id)}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${activePatient?.booking_id === b.booking_id ? 'bg-[#00A8A8]/5 border-[#00A8A8] shadow-md transform scale-[1.02]' : 'bg-white border-slate-100 hover:border-[#00A8A8]/50 hover:shadow-sm'}`}>
                      <p className="font-black text-[#0A192F]">{b.patient_name}</p>
                      <p className="text-xs text-[#00A8A8] font-bold mt-1 tracking-wider">{b.patient_id}</p>
                      <div className="flex items-center gap-1.5 mt-3 text-[10px] text-slate-400 font-bold uppercase">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                        Booked: {new Date(b.booked_at).toLocaleTimeString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <h2 className="text-lg font-black text-[#0A192F] mb-4">Search Records</h2>
              <div className="relative mb-5">
                <input type="text" placeholder="Search Patient ID..." 
                  className="w-full border border-slate-200 p-3 pl-10 rounded-xl focus:ring-2 focus:ring-[#00A8A8] outline-none text-sm transition"
                  value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
              </div>
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                {filteredTreated.length === 0 ? <p className="text-slate-400 text-sm text-center py-4">No records found.</p> : (
                  filteredTreated.map(t => (
                    <div key={t.booking_id} onClick={() => handleSelectPatient(t.patient_id)}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${activePatient?.patient_id === t.patient_id ? 'bg-[#00A8A8]/5 border-[#00A8A8] shadow-md' : 'bg-white border-slate-100 hover:border-[#00A8A8]/50'}`}>
                      <p className="font-black text-[#0A192F]">{t.patient_name}</p>
                      <p className="text-xs text-[#00A8A8] font-bold mt-1 tracking-wider">{t.patient_id}</p>
                      <p className="text-[10px] text-slate-400 mt-3 font-bold uppercase">Last Visit: {new Date(t.treated_at).toLocaleDateString()}</p>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        {/* RIGHT AREA (Active Consultation or History) */}
        <div className="lg:col-span-2">
          {activePatient ? (
            <div className="space-y-6 animate-fade-in">
              {/* INTAKE FORM (Only if booking is active/waiting) */}
              {activeTab === 'waiting' && activePatient.booking_id && (
                <div className="bg-white p-6 md:p-8 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-t-4 border-[#0A192F]">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-[#0A192F] rounded-full flex items-center justify-center text-white font-black text-lg">
                      {activePatient.patient_id.slice(-1)}
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-[#0A192F]">Active Consultation</h2>
                      <p className="text-xs text-slate-500 font-bold">{activePatient.patient_id}</p>
                    </div>
                  </div>
                  
                  <form onSubmit={handleSaveRecord} className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Complaint</label>
                      <textarea required placeholder="What is the patient complaining of?" className="w-full border border-slate-200 p-3 rounded-xl h-20 outline-none focus:ring-2 focus:ring-[#00A8A8] resize-none bg-slate-50 transition" 
                        value={newRecord.complaint} onChange={e => setNewRecord({...newRecord, complaint: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Diagnosis</label>
                      <textarea required placeholder="What is your clinical diagnosis?" className="w-full border border-slate-200 p-3 rounded-xl h-20 outline-none focus:ring-2 focus:ring-[#00A8A8] resize-none bg-slate-50 transition" 
                        value={newRecord.diagnosis} onChange={e => setNewRecord({...newRecord, diagnosis: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Medication / Treatment</label>
                      <textarea required placeholder="Prescribe medication or treatment plan..." className="w-full border border-slate-200 p-3 rounded-xl h-20 outline-none focus:ring-2 focus:ring-[#00A8A8] resize-none bg-slate-50 transition" 
                        value={newRecord.medication} onChange={e => setNewRecord({...newRecord, medication: e.target.value})} />
                    </div>
                    <button type="submit" disabled={isSaving} className="w-full bg-[#D4AF37] text-[#0A192F] font-black py-4 rounded-xl hover:bg-yellow-400 transition shadow-lg uppercase tracking-wider text-sm mt-2 transform hover:scale-[1.01]">
                      {isSaving ? 'Saving...' : 'Save Record & Mark as Attended'}
                    </button>
                  </form>
                </div>
              )}

              {/* HISTORY TIMELINE */}
              <div>
                <h3 className="text-lg font-black text-[#0A192F] mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[#00A8A8]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                  Medical History
                </h3>
                {records.length === 0 ? (
                  <div className="bg-white p-8 rounded-3xl text-center text-slate-400 font-bold border border-slate-200 border-dashed">No past records found for this patient.</div>
                ) : (
                  <div className="space-y-4">
                    {records.map(rec => (
                      <div key={rec.id} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 hover:shadow-md transition">
                        <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                          <p className="font-bold text-[#00A8A8] text-sm">{new Date(rec.date).toLocaleString()}</p>
                          <p className="text-[10px] text-slate-500 font-black uppercase bg-slate-100 px-2 py-1 rounded-md tracking-wider">{rec.doctor_name}</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div>
                            <p className="text-[10px] text-slate-400 uppercase font-black mb-1 tracking-wider">Complaint</p>
                            <p className="text-sm font-medium text-slate-800">{rec.complaint}</p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 uppercase font-black mb-1 tracking-wider">Diagnosis</p>
                            <div onClick={() => setRevealedRecordId(revealedRecordId === rec.id ? null : rec.id)}
                              className={`cursor-pointer transition-all duration-300 ${revealedRecordId === rec.id ? 'blur-none' : 'blur-[4px] hover:blur-none select-none'}`}>
                              <p className="text-[#0A192F] font-bold text-sm bg-[#00A8A8]/10 p-1.5 rounded-md inline-block">{rec.diagnosis}</p>
                            </div>
                            {revealedRecordId !== rec.id && <p className="text-[9px] text-[#00A8A8] mt-1 font-black uppercase tracking-widest animate-pulse">Click to reveal</p>}
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 uppercase font-black mb-1 tracking-wider">Medication</p>
                            <p className="text-sm font-medium text-slate-800">{rec.medication}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white h-full min-h-[400px] flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 text-slate-400">
              <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                <svg className="w-10 h-10 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
              </div>
              <p className="font-bold text-lg text-slate-500">Select a patient</p>
              <p className="text-sm">Click a record from the sidebar to view details.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 4. MAIN APP ROUTER
// ==========================================
export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const savedUser = localStorage.getItem('fivecare_user');
    if (savedUser) setUser(JSON.parse(savedUser));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('fivecare_user');
    localStorage.removeItem('fivecare_token');
    setUser(null);
  };

  return (
    <Router>
      <Routes>
        <Route path="/" element={user ? <Navigate to={user.role === 'nurse' ? '/nurse' : '/doctor'} /> : <Login setAuth={setUser} />} />
        <Route path="/nurse" element={user?.role === 'nurse' ? <NurseDashboard user={user} onLogout={handleLogout} /> : <Navigate to="/" />} />
        <Route path="/doctor" element={user?.role === 'doctor' ? <DoctorDashboard user={user} onLogout={handleLogout} /> : <Navigate to="/" />} />
      </Routes>
    </Router>
  );
}