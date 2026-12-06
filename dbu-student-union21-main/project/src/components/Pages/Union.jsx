/** @format */
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Loader, Users, ShieldAlert, Sparkles, X, Upload, Image as ImageIcon, Edit, Trash2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import toast from "react-hot-toast";
import { API_ORIGIN as API_BASE } from "../../services/api";

export const Union = () => {
  const { user } = useAuth();
  const isAdmin = user && (user.role === "system_admin" || user.role === "admin" || user.isAdmin === true) && (user.username === "dbu10101030" || user.username?.toLowerCase() === "dbu10101030");
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal & Edit/Add State
  const [openModal, setOpenModal] = useState(false);
  const [activeProfile, setActiveProfile] = useState(null); // null = Add, object = Edit
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    title: "",
    nameAm: "",
    titleAm: "",
    signatureUrl: "",
    department: "",
    background: "",
    responsibility: "",
    pageGroup: "student_union",
    priority: 4
  });
  const [preview, setPreview] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const fileInputRef = useRef(null);

  const fetchUnion = async () => {
    try {
      setLoading(true);
      const url = isAdmin 
        ? `${API_BASE}/api/staff/admin/all?pageGroup=student_union`
        : `${API_BASE}/api/staff?pageGroup=student_union`;
      
      const headers = {};
      if (isAdmin) {
        headers.Authorization = `Bearer ${localStorage.getItem("token")}`;
      }
      
      const res = await fetch(url, { headers });
      const data = await res.json();
      if (data.success) {
        setProfiles(data.profiles);
      } else {
        setError(data.message || "Failed to load profiles");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const [departments, setDepartments] = useState([]);

  const fetchDepartments = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/departments`);
      const data = await res.json();
      if (data.success) setDepartments(data.departments);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchUnion();
    fetchDepartments();
  }, []);

  const handleFiles = (files) => {
    const file = files[0];
    if (!file || !file.type.startsWith("image/")) {
      toast.error("Only image files are allowed");
      return;
    }
    setPendingFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleAddClick = () => {
    setActiveProfile(null);
    setFormData({
      name: "",
      title: "",
      nameAm: "",
      titleAm: "",
      signatureUrl: "",
      department: "",
      background: "",
      responsibility: "",
      pageGroup: "student_union",
      priority: 4
    });
    setPreview(null);
    setPendingFile(null);
    setOpenModal(true);
  };

  const handleEditClick = (profile) => {
    setActiveProfile(profile);
    setFormData({
      name: profile.name,
      title: profile.title,
      nameAm: profile.nameAm || "",
      titleAm: profile.titleAm || "",
      signatureUrl: profile.signatureUrl || "",
      department: profile.department || "",
      background: profile.background || "",
      responsibility: profile.responsibility || "",
      pageGroup: profile.pageGroup || "student_union",
      priority: profile.priority !== undefined ? profile.priority : 4
    });
    setPreview(profile.imageUrl?.startsWith("/uploads") ? `${API_BASE}${profile.imageUrl}` : profile.imageUrl);
    setPendingFile(null);
    setOpenModal(true);
  };

  const handleDeactivateToggleClick = async (profile) => {
    const nextStatus = profile.isActive === false ? true : false;
    const confirmMessage = nextStatus
      ? `Are you sure you want to reactivate ${profile.name}?`
      : `Are you sure you want to deactivate ${profile.name}? It will be hidden from public directories.`;
      
    if (!window.confirm(confirmMessage)) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/staff/${profile._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ isActive: nextStatus })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(nextStatus ? "Profile reactivated successfully!" : "Profile deactivated successfully!");
        fetchUnion();
      } else {
        toast.error(data.message || "Failed to update profile status");
      }
    } catch (err) {
      toast.error("Network error updating profile status");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);

    try {
      const data = new FormData();
      data.append("name", formData.name);
      data.append("title", formData.title);
      data.append("nameAm", formData.nameAm);
      data.append("titleAm", formData.titleAm);
      data.append("signatureUrl", formData.signatureUrl);
      data.append("department", formData.department);
      data.append("background", formData.background);
      data.append("responsibility", formData.responsibility);
      data.append("pageGroup", formData.pageGroup);
      data.append("priority", formData.priority);
      
      if (pendingFile) {
        data.append("image", pendingFile);
      }

      const url = activeProfile 
        ? `${API_BASE}/api/staff/${activeProfile._id}`
        : `${API_BASE}/api/staff`;
        
      const method = activeProfile ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: data
      });

      const result = await res.json();
      if (result.success || result._id) {
        toast.success(`Profile successfully ${activeProfile ? "updated" : "created"}!`);
        setOpenModal(false);
        setActiveProfile(null);
        setPendingFile(null);
        setPreview(null);
        fetchUnion();
      } else {
        toast.error(result.message || "Failed to save profile slot");
      }
    } catch (err) {
      toast.error("Network error saving profile");
    } finally {
      setUploading(false);
    }
  };

  // ── HARDCODED SEMANTIC SECTIONS for Student Union Executive Committee ──
  // Sections: President, Vice Presidents, Secretary, Coordinators & Committee
  // Uses priority with intelligent fallback to title match if default priority was used
  const UNION_SECTIONS = [
    { key: "president", label: "Student Union President" },
    { key: "vice_president", label: "Vice Presidents" },
    { key: "secretary", label: "Secretary" },
    { key: "coordinators", label: "Coordinators & Committee" },
  ];

  const getSectionProfiles = (sectionKey) => {
    return profiles.filter((p) => {
      const titleLower = (p.title || "").toLowerCase().trim();
      const priority = p.priority ?? 10;

      const isPres =
        priority === 1 ||
        (priority >= 4 && (titleLower === "president" || (titleLower.includes("president") && !titleLower.includes("vice"))));
      if (sectionKey === "president") return isPres;

      const isVP =
        priority === 2 ||
        (priority >= 4 && titleLower.includes("vice president"));
      if (sectionKey === "vice_president") return isVP;

      const isSec =
        priority === 3 ||
        (priority >= 4 && titleLower.includes("secretary"));
      if (sectionKey === "secretary") return isSec;

      if (sectionKey === "coordinators") {
        return !isPres && !isVP && !isSec;
      }
      return false;
    });
  };

  const renderProfileCard = (profile, index) => {
    const imageUrl = profile.imageUrl?.startsWith("/uploads")
      ? `${API_BASE}${profile.imageUrl}`
      : (profile.imageUrl || "");
    return (
      <motion.div
        key={profile._id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        className={`relative bg-white rounded-2xl p-5 sm:p-6 shadow-sm border ${
          profile.isActive === false
            ? 'opacity-60 border-amber-200 bg-amber-50/10'
            : 'border-gray-200/80 hover:border-blue-200'
        } flex flex-col items-center text-center h-full cursor-pointer transition-all duration-300 ease-in-out hover:scale-[1.02] hover:shadow-[0_10px_30px_rgba(37,99,235,0.08)] group`}
        onClick={() => navigate(`/profile/${profile._id}`)}
      >
        {isAdmin && (
          <div className="absolute top-2 right-2 flex gap-1.5 z-10 bg-white/95 p-1 rounded-md shadow border border-sky-100">
            <button
              onClick={(e) => { e.stopPropagation(); handleEditClick(profile); }}
              className="text-blue-600 hover:text-blue-800 font-bold text-xs px-2 py-1 rounded hover:bg-sky-50 transition-colors"
              title="Edit details"
            >✏️ Edit</button>
            <button
              onClick={(e) => { e.stopPropagation(); handleDeactivateToggleClick(profile); }}
              className={`${
                profile.isActive === false
                  ? 'text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50'
                  : 'text-amber-600 hover:text-amber-800 hover:bg-amber-50'
              } font-bold text-xs px-2 py-1 rounded transition-colors`}
              title={profile.isActive === false ? "Activate profile" : "Deactivate profile"}
            >
              {profile.isActive === false ? "✅ Activate" : "🚫 Deactivate"}
            </button>
          </div>
        )}
        {profile.isActive === false && (
          <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-amber-200 uppercase tracking-wider mb-3">
            Deactivated
          </span>
        )}
        <div className="w-36 h-44 sm:w-44 sm:h-52 rounded-2xl mb-5 overflow-hidden border-4 border-blue-50 bg-gray-50 shadow-md flex items-center justify-center flex-shrink-0">
          <img
            src={imageUrl}
            alt={profile.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name)}&background=EFF6FF&color=2563EB&size=256&bold=true`;
            }}
          />
        </div>
        <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors line-clamp-1">{profile.name}</h3>
        <p className="text-blue-600 font-semibold text-xs sm:text-sm mb-3 min-h-[1.25rem]">{profile.title}</p>
        <div className="text-gray-600 text-xs sm:text-sm mb-5 flex-grow text-left w-full bg-gray-50/80 p-3.5 rounded-xl border border-gray-100 line-clamp-3">
          <p>{profile.background || "No bio summary listed."}</p>
        </div>
        <div className="mt-auto w-full pt-4 border-t border-gray-100">
          <span className="text-blue-600 font-bold hover:underline flex items-center justify-center gap-1.5 text-xs sm:text-sm">
            View Full Profile <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </span>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 pt-8 sm:pt-12 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto">
        
        {/* Page Header */}
        <div className="text-center mb-12 sm:mb-16 relative">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-6 opacity-10">
            <Users className="w-20 sm:w-24 h-20 sm:h-24 text-blue-600" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-100 uppercase tracking-widest mb-3 sm:mb-4">
            <Sparkles className="w-3.5 h-3.5" /> Student Voice
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-gray-950 mb-3 sm:mb-4 tracking-tight">
            Student Union
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-gray-600 max-w-2xl mx-auto mb-6">
            Meet your elected Student Union representatives leading student initiatives, organizing campus events, and representing student rights.
          </p>

          {isAdmin && (
            <div className="flex justify-center">
              <button
                onClick={handleAddClick}
                className="mb-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 sm:py-3 px-5 sm:px-6 rounded-lg shadow-md transition duration-200 text-sm sm:text-base cursor-pointer"
              >
                ➕ Add Completely New Leader
              </button>
            </div>
          )}
        </div>

        {/* Profiles Grid */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="text-center">
              <Loader className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
              <p className="text-gray-500 font-medium">Loading union profiles...</p>
            </div>
          </div>
        ) : error ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-gray-200 max-w-md mx-auto shadow-sm">
            <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-1">Failed to load profiles</h3>
            <p className="text-gray-500 text-sm px-6">{error}</p>
          </div>
        ) : profiles.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-gray-200 max-w-md mx-auto shadow-sm">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-1">No Student Union Profiles</h3>
            <p className="text-gray-500 text-sm px-6">No profiles found in the database. Add union representatives through the Admin panel.</p>
          </div>
        ) : (
          <div className="space-y-12 sm:space-y-16">
            {/* ── Student Union Executive Committee: hardcoded semantic sections ── */}
            {UNION_SECTIONS.map(({ key, label }) => {
              const sectionProfiles = getSectionProfiles(key);
              if (sectionProfiles.length === 0) return null;
              return (
                <div key={key} className="space-y-6">
                  <div className="flex items-center gap-4">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight whitespace-nowrap">
                      {label}
                    </h2>
                    <div className="h-[2px] bg-blue-100 w-full rounded-full" />
                  </div>
                  {sectionProfiles.length === 1 ? (
                    <div className="flex justify-center">
                      <div className="w-full max-w-sm sm:max-w-md">
                        {renderProfileCard(sectionProfiles[0], 0)}
                      </div>
                    </div>
                  ) : sectionProfiles.length === 2 ? (
                    <div className="flex flex-wrap justify-center gap-6 sm:gap-8">
                      {sectionProfiles.map((profile, index) => (
                        <div key={profile._id} className="w-full sm:w-[320px] lg:w-[360px]">
                          {renderProfileCard(profile, index)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
                      {sectionProfiles.map((profile, index) =>
                        renderProfileCard(profile, index)
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* Unified Edit/Add Popup Modal */}
      <AnimatePresence>
        {openModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100"
            >
              <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" />
                  {activeProfile ? "Modify Union Representative Slot" : "Reserve New Union Representative Slot"}
                </h2>
                <button onClick={() => setOpenModal(false)} className="text-gray-400 hover:text-gray-600 p-1">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Photo Upload Box */}
                  <div className="md:col-span-1">
                    <label className="block text-sm font-bold text-gray-700 mb-2">Profile Photo</label>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden border-2 border-dashed border-gray-300 hover:border-blue-500 bg-gray-55 cursor-pointer flex flex-col items-center justify-center group transition-all"
                    >
                      {preview ? (
                        <>
                          <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-white font-medium flex items-center gap-2"><Upload className="w-4 h-4"/> Change Photo</span>
                          </div>
                        </>
                      ) : (
                        <div className="text-center p-4">
                          <ImageIcon className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                          <p className="text-xs text-gray-500 font-medium">Click to upload</p>
                        </div>
                      )}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFiles(e.target.files)}
                      />
                    </div>
                  </div>

                  {/* Text inputs */}
                  <div className="md:col-span-2 space-y-4">
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-800"
                        placeholder="e.g. Addisu Yirdaw"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Official Title *</label>
                      <input
                        type="text"
                        required
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-800"
                        placeholder="e.g. Student Union President"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">
                        Amharic Registered Name {formData.priority === 1 ? "*" : ""}
                      </label>
                      <input
                        type="text"
                        required={formData.priority === 1}
                        value={formData.nameAm}
                        onChange={(e) => setFormData({ ...formData, nameAm: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-800"
                        placeholder="Enter the registered name in Amharic"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">
                        Official Title in Amharic {formData.priority === 1 ? "*" : ""}
                      </label>
                      <input
                        type="text"
                        required={formData.priority === 1}
                        value={formData.titleAm}
                        onChange={(e) => setFormData({ ...formData, titleAm: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-800"
                        placeholder="Enter the official title in Amharic"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">
                        Authorized Signature Image URL/Path {formData.priority === 1 ? "*" : ""}
                      </label>
                      <input
                        type="text"
                        required={formData.priority === 1}
                        value={formData.signatureUrl}
                        onChange={(e) => setFormData({ ...formData, signatureUrl: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-800"
                        placeholder="Paste the configured authorized signature URL or path"
                      />
                      <p className="mt-1 text-xs text-gray-500">
                        Use only the authorized signature asset; profile photos are not accepted as signatures.
                      </p>
                    </div>

                    <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Department / Profession *</label>
                    <input
                      type="text"
                      required
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-800"
                      placeholder="e.g. Student Affairs Council"
                      list="union-depts-datalist"
                    />
                    <datalist id="union-depts-datalist">
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Rank Priority <span className="font-normal text-gray-400">(1=President, 2=VP, 3=Secretary, 4=Coordinator)</span></label>
                    <select
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white text-gray-800 outline-none"
                    >
                      <option value={1}>1 — Student Union President</option>
                      <option value={2}>2 — Vice President</option>
                      <option value={3}>3 — Secretary</option>
                      <option value={4}>4 — Coordinator / Committee Member</option>
                    </select>
                  </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* pageGroup selector */}
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Page Directory Group *</label>
                    <select
                      value={formData.pageGroup}
                      onChange={(e) => setFormData({ ...formData, pageGroup: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white text-gray-855 outline-none"
                      required
                    >
                      <option value="university_exec">University Executives</option>
                      <option value="student_union">Student Union</option>
                      <option value="student_services">Student Services</option>
                      <option value="dormitory">Dormitory Management</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Background Paragraph *</label>
                    <textarea
                      required
                      rows="3"
                      value={formData.background}
                      onChange={(e) => setFormData({ ...formData, background: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none text-gray-800"
                      placeholder="Academic history, election background, credentials..."
                    ></textarea>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Responsibility / Function Details *</label>
                    <textarea
                      required
                      rows="3"
                      value={formData.responsibility}
                      onChange={(e) => setFormData({ ...formData, responsibility: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none text-gray-800"
                      placeholder="Mandates, representative duties, committee roles..."
                    ></textarea>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setOpenModal(false)}
                    className="px-5 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-70"
                  >
                    {uploading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                    {uploading ? "Saving..." : activeProfile ? "Update Profile Slot" : "Create Profile Slot"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Union;
