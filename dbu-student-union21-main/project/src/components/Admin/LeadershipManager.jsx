/** @format */
import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../../contexts/AuthContext";
import { Upload, Trash2, Edit, Plus, CheckCircle, AlertCircle, X, Users, Image as ImageIcon } from "lucide-react";
import { API_ORIGIN as API_BASE } from "../../services/api";
import SignaturePad from "./SignaturePad";

export const LeadershipManager = () => {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const [signatoryPositions, setSignatoryPositions] = useState([]);
  const [signatoryForms, setSignatoryForms] = useState({});
  const [signatureFiles, setSignatureFiles] = useState({});
  const [signatureFileSources, setSignatureFileSources] = useState({});
  const [signaturePadResetKey, setSignaturePadResetKey] = useState(0);
  const [signatoryLoading, setSignatoryLoading] = useState(false);
  const [signatorySaving, setSignatorySaving] = useState({});
  const [signatoryError, setSignatoryError] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    title: "",
    pageGroup: "university_exec",
    department: "",
    background: "",
    responsibility: "",
    order: 0,
    isActive: true
  });
  const [preview, setPreview] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const fileInputRef = useRef(null);

  const [departments, setDepartments] = useState([]);
  const [newDeptName, setNewDeptName] = useState("");
  const [deptLoading, setDeptLoading] = useState(false);

  const fetchDepartments = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/departments`);
      const data = await res.json();
      if (data.success) setDepartments(data.departments);
    } catch (err) {
      console.error("Failed to fetch departments:", err);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    setDeptLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/departments`, {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name: newDeptName.trim() })
      });
      const data = await res.json();
      if (data.success) {
        showToast("Department created successfully!");
        setNewDeptName("");
        fetchDepartments();
      } else {
        showToast(data.message || "Failed to create department", "error");
      }
    } catch {
      showToast("Network error creating department", "error");
    } finally {
      setDeptLoading(false);
    }
  };

  const handleDeleteDepartment = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete the department "${name}"? This will remove it from the header navigation bar.`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/departments/${id}`, {
        method: "DELETE",
        headers: authHeaders()
      });
      const data = await res.json();
      if (data.success) {
        showToast("Department deleted successfully!");
        fetchDepartments();
      } else {
        showToast(data.message || "Failed to delete department", "error");
      }
    } catch {
      showToast("Network error deleting department", "error");
    }
  };

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  });

  const fetchProfiles = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/staff/admin/all`, { headers: authHeaders() });
      const data = await res.json();
      if (data.success) setProfiles(data.profiles);
    } catch {
      showToast("Failed to load profiles", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchCertificateSignatories = async () => {
    try {
      setSignatoryLoading(true);
      setSignatoryError("");
      const res = await fetch(`${API_BASE}/api/staff/admin/certificate-signatories`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to load certificate signatories.");
      }
      setSignatoryPositions(data.positions || []);
      const forms = {};
      (data.positions || []).forEach((position) => {
        (position.records || []).forEach((record) => {
          forms[record._id] = {
            name: record.name || "",
            nameAm: record.nameAm || "",
            titleAm: record.titleAm || "",
          };
        });
      });
      setSignatoryForms(forms);
      setSignatureFiles({});
      setSignatureFileSources({});
      setSignaturePadResetKey((current) => current + 1);
    } catch (err) {
      setSignatoryError(err.message || "Failed to load certificate signatories.");
    } finally {
      setSignatoryLoading(false);
    }
  };

  useEffect(() => {
    if (user?.isAdmin) {
      fetchProfiles();
      fetchDepartments();
      fetchCertificateSignatories();
    }
  }, [user]);

  const updateSignatoryForm = (recordId, field, value) => {
    setSignatoryForms((current) => ({
      ...current,
      [recordId]: { ...current[recordId], [field]: value },
    }));
  };

  const handleSignatureFile = (recordId, file) => {
    if (!file) {
      setSignatureFiles((current) => {
        const next = { ...current };
        delete next[recordId];
        return next;
      });
      setSignatureFileSources((current) => {
        const next = { ...current };
        delete next[recordId];
        return next;
      });
      return;
    }
    if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type)) {
      showToast("Choose a PNG, JPEG, GIF, or WebP signature image.", "error");
      return;
    }
    setSignatureFiles((current) => ({ ...current, [recordId]: file }));
    setSignatureFileSources((current) => ({ ...current, [recordId]: "upload" }));
  };

  const handleSignatureDrawing = (recordId, blob) => {
    setSignatureFiles((current) => ({ ...current, [recordId]: blob }));
    setSignatureFileSources((current) => ({ ...current, [recordId]: "drawing" }));
  };

  const clearSignatureDrawing = (recordId) => {
    if (signatureFileSources[recordId] !== "drawing") return;
    setSignatureFiles((current) => {
      const next = { ...current };
      delete next[recordId];
      return next;
    });
    setSignatureFileSources((current) => {
      const next = { ...current };
      delete next[recordId];
      return next;
    });
  };

  const saveCertificateSignatory = async (position, record) => {
    if (position.matchCount !== 1) return;
    setSignatorySaving((current) => ({ ...current, [record._id]: true }));
    try {
      const form = signatoryForms[record._id] || {};
      const body = new FormData();
      body.append("name", form.name || "");
      body.append("nameAm", form.nameAm || "");
      body.append("titleAm", form.titleAm || "");
      if (signatureFiles[record._id]) {
        const isDrawing = signatureFileSources[record._id] === "drawing";
        const filename = isDrawing
          ? "drawn-signature.png"
          : signatureFiles[record._id].name || "signature-image";
        body.append("signature", signatureFiles[record._id], filename);
      }
      const res = await fetch(
        `${API_BASE}/api/staff/admin/certificate-signatories/${record._id}`,
        { method: "PUT", headers: authHeaders(), body }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not save certificate signatory.");
      }
      showToast("Certificate signatory saved.");
      await fetchCertificateSignatories();
    } catch (err) {
      showToast(err.message || "Could not save certificate signatory.", "error");
    } finally {
      setSignatorySaving((current) => ({ ...current, [record._id]: false }));
    }
  };

  const handleFiles = (files) => {
    const file = files[0];
    if (!file || !file.type.startsWith("image/")) {
      showToast("Only image files are allowed", "error");
      return;
    }
    setPendingFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      title: "",
      pageGroup: "university_exec",
      department: "",
      background: "",
      responsibility: "",
      order: 0,
      isActive: true
    });
    setPendingFile(null);
    setPreview(null);
    setEditingId(null);
    setShowModal(false);
  };

  const handleEdit = (profile) => {
    setFormData({
      name: profile.name,
      title: profile.title,
      pageGroup: profile.pageGroup || "university_exec",
      department: profile.department || "",
      background: profile.background || "",
      responsibility: profile.responsibility || "",
      order: profile.order !== undefined ? profile.order : 0,
      isActive: profile.isActive !== undefined ? profile.isActive : true
    });
    setPreview(profile.imageUrl.startsWith("/uploads") ? `${API_BASE}${profile.imageUrl}` : profile.imageUrl);
    setPendingFile(null);
    setEditingId(profile._id);
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setUploading(true);

    try {
      const data = new FormData();
      data.append("name", formData.name);
      data.append("title", formData.title);
      data.append("pageGroup", formData.pageGroup);
      data.append("department", formData.department);
      data.append("background", formData.background);
      data.append("responsibility", formData.responsibility);
      data.append("order", formData.order);
      data.append("isActive", formData.isActive);

      if (pendingFile) {
        data.append("image", pendingFile);
      }

      const url = editingId 
        ? `${API_BASE}/api/staff/${editingId}`
        : `${API_BASE}/api/staff`;
      
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: data,
      });

      const result = await res.json();
      if (result.success) {
        showToast(`Profile ${editingId ? "updated" : "added"} successfully`);
        fetchProfiles();
        resetForm();
      } else {
        showToast(result.message || "Failed to save profile", "error");
      }
    } catch {
      showToast("Network error", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this profile?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/staff/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setProfiles((prev) => prev.filter((p) => p._id !== id));
        showToast("Profile deleted");
      } else {
         showToast(data.message || "Failed to delete", "error");
      }
    } catch {
      showToast("Failed to delete profile", "error");
    }
  };

  const toggleActive = async (profile) => {
    try {
      const res = await fetch(`${API_BASE}/api/staff/${profile._id}`, {
        method: "PUT",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !profile.isActive }),
      });
      const data = await res.json();
      if (data.success) {
        setProfiles((prev) => prev.map((p) => p._id === profile._id ? { ...p, isActive: !p.isActive } : p));
        showToast(`Profile ${!profile.isActive ? "shown" : "hidden"}`);
      }
    } catch {
      showToast("Failed to update profile status", "error");
    }
  };

  const getPageGroupLabel = (group) => {
    switch (group) {
      case "university_exec": return "University Executives";
      case "student_union": return "Student Union";
      case "student_services": return "Student Services";
      case "dormitory": return "Dormitory Management";
      default: return group;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-lg text-white font-semibold
              ${toast.type === "error" ? "bg-red-600" : "bg-emerald-600"}`}
          >
            {toast.type === "error" ? <AlertCircle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
              <Users className="w-8 h-8 text-blue-600" />
              Staff &amp; Leadership Manager
            </h1>
            <p className="text-gray-600 mt-1">Manage staff profiles for Executives, Student Union, Student Services, and Dormitories</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
          >
            <Plus className="w-5 h-5" /> Add Staff Member
          </button>
        </div>

        <section className="mb-8 rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-gray-900">Certificate Signatories</h2>
            <p className="mt-1 text-sm text-gray-600">
              Configure the active canonical officials only. Official page groups and English titles are locked; replacing a signature keeps earlier certificate image URLs available.
            </p>
          </div>
          {signatoryLoading ? (
            <p className="text-sm text-gray-500">Loading active signatory records...</p>
          ) : signatoryError ? (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{signatoryError}</p>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {signatoryPositions.map((position) => (
                <div key={position.key} className="rounded-xl border border-gray-200 p-4">
                  <div className="mb-4">
                    <h3 className="font-semibold text-gray-900">{position.label}</h3>
                    <p className="text-sm text-gray-600">{position.officialTitle}</p>
                    <p className="text-xs text-gray-500">
                      {position.pageGroup} · priority {position.priority}
                    </p>
                  </div>
                  {position.records.length === 0 ? (
                    <p className="text-sm text-amber-700">
                      No active record with this exact official title was found.
                    </p>
                  ) : (
                    <div className="space-y-5">
                      {position.records.map((record) => {
                        const form = signatoryForms[record._id] || {};
                        const signatureUrl = record.signatureUrl
                          ? (/^https?:/i.test(record.signatureUrl)
                            ? record.signatureUrl
                            : `${API_BASE}${record.signatureUrl}`)
                          : "";
                        return (
                          <div key={record._id} className="space-y-3">
                            {position.matchCount > 1 && (
                              <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">
                                Multiple active records match this official position. Resolve duplicates in Team Manager before editing.
                              </p>
                            )}
                            {Number(record.priority) !== Number(position.priority) && (
                              <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">
                                Current priority is {record.priority}; certificate issuance also requires priority {position.priority}. Use the approved signatory configuration workflow to correct it.
                              </p>
                            )}
                            <label className="block text-sm font-medium text-gray-700">
                              Official English name
                              <input
                                type="text"
                                value={form.name || ""}
                                onChange={(e) => updateSignatoryForm(record._id, "name", e.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                                required
                              />
                            </label>
                            <label className="block text-sm font-medium text-gray-700">
                              Official title in English (fixed)
                              <input
                                type="text"
                                value={position.officialTitle}
                                readOnly
                                className="mt-1 w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-gray-600"
                              />
                            </label>
                            <label className="block text-sm font-medium text-gray-700">
                              Official name in Amharic
                              <input
                                type="text"
                                value={form.nameAm || ""}
                                onChange={(e) => updateSignatoryForm(record._id, "nameAm", e.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                                dir="auto"
                              />
                            </label>
                            <label className="block text-sm font-medium text-gray-700">
                              Official title in Amharic
                              <input
                                type="text"
                                value={form.titleAm || ""}
                                onChange={(e) => updateSignatoryForm(record._id, "titleAm", e.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                                dir="auto"
                              />
                            </label>
                            <div className="space-y-3">
                              <SignaturePad
                                disabled={Boolean(signatorySaving[record._id])}
                                resetKey={signaturePadResetKey}
                                onClear={() => clearSignatureDrawing(record._id)}
                                onUseDrawing={(blob) => handleSignatureDrawing(record._id, blob)}
                              />
                              <label className="block text-sm font-medium text-gray-700">
                                Or upload an authorized signature image
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/gif,image/webp"
                                  onChange={(e) => handleSignatureFile(record._id, e.target.files?.[0])}
                                  className="mt-1 block w-full text-sm"
                                />
                              </label>
                              {signatureFiles[record._id] ? (
                                <p className="mt-2 text-xs text-gray-600">
                                  {signatureFileSources[record._id] === "drawing"
                                    ? "Drawn signature selected; it will be stored as a PNG when saved."
                                    : `Selected upload: ${signatureFiles[record._id].name}`}
                                </p>
                              ) : signatureUrl ? (
                                <img
                                  src={signatureUrl}
                                  alt={`${position.label} saved signature`}
                                  className="mt-2 h-14 max-w-48 object-contain"
                                />
                              ) : (
                                <p className="mt-2 text-xs text-amber-700">No signature image configured.</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => saveCertificateSignatory(position, record)}
                              disabled={position.matchCount !== 1 || signatorySaving[record._id]}
                              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {signatorySaving[record._id] ? "Saving..." : "Save signatory"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Manage Departments */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Plus className="w-5 h-5 text-blue-600" />
                Departments Manager
              </h2>
              
              <form onSubmit={handleCreateDepartment} className="space-y-3 mb-6">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Create New Department</label>
                  <input
                    type="text"
                    required
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="e.g. University Dining Office"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={deptLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg font-semibold text-sm shadow-sm transition-colors disabled:opacity-70"
                >
                  {deptLoading ? "Creating..." : "[ + Create New Department ]"}
                </button>
              </form>

              <hr className="border-gray-100 my-4" />

              <div>
                <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Active Departments ({departments.length})</h3>
                {departments.length === 0 ? (
                  <p className="text-xs text-gray-400">No departments added yet.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {departments.map((dept) => (
                      <div key={dept._id} className="flex justify-between items-center bg-gray-50 px-3 py-2 rounded-lg border border-gray-100 group">
                        <span className="text-sm font-semibold text-gray-800 truncate" title={dept.name}>
                          {dept.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteDepartment(dept._id, dept.name)}
                          className="text-gray-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors"
                          title="Delete Department"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Profiles Grid */}
          <div className="lg:col-span-2">
            {loading ? (
              <div className="flex justify-center py-20">
                <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : profiles.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-2xl border border-gray-200 shadow-sm">
                <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-1">No profiles yet</h3>
                <p className="text-gray-500">Click "Add Staff Member" to get started.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {profiles.map((profile) => (
                  <div key={profile._id} className={`bg-white rounded-2xl shadow-sm border transition-all hover:shadow-md ${profile.isActive ? 'border-gray-200' : 'border-gray-200 opacity-60'}`}>
                    <div className="relative h-48 rounded-t-2xl overflow-hidden bg-gray-100">
                      <img
                        src={profile.imageUrl.startsWith("/uploads") ? `${API_BASE}${profile.imageUrl}` : profile.imageUrl}
                        alt={profile.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name)}&background=EBF5FF&color=1E3A8A`; }}
                      />
                      <div className="absolute top-3 right-3 flex gap-2">
                        <button
                          onClick={() => toggleActive(profile)}
                          className={`px-2 py-1 text-xs font-bold rounded-md text-white shadow-sm ${profile.isActive ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-gray-500 hover:bg-gray-600'}`}
                        >
                          {profile.isActive ? "LIVE" : "HIDDEN"}
                        </button>
                      </div>
                      <div className="absolute top-3 left-3 flex flex-col gap-1">
                        <span className="bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                          Order: {profile.order}
                        </span>
                      </div>
                    </div>
                    
                    <div className="p-5">
                      <span className="inline-block bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded-md mb-2 font-semibold">
                        {getPageGroupLabel(profile.pageGroup)}
                      </span>
                      <h3 className="font-bold text-lg text-gray-900 line-clamp-1">{profile.name}</h3>
                      <p className="text-gray-700 font-medium text-sm mb-1 line-clamp-1">{profile.title}</p>
                      <p className="text-gray-550 text-xs mb-3 line-clamp-1">Dept: {profile.department}</p>
                      
                      <div className="flex gap-2 pt-3 border-t border-gray-100">
                        <button
                          onClick={() => handleEdit(profile)}
                          className="flex-1 flex items-center justify-center gap-1 py-2 bg-gray-50 hover:bg-blue-50 text-gray-700 hover:text-blue-700 rounded-lg transition-colors border border-gray-200 hover:border-blue-200"
                        >
                          <Edit className="w-4 h-4" /> Edit
                        </button>
                        <button
                          onClick={() => handleDelete(profile._id)}
                          className="w-10 flex items-center justify-center bg-gray-50 hover:bg-red-50 text-gray-500 hover:text-red-600 rounded-lg transition-colors border border-gray-200 hover:border-red-200"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Add/Edit Modal */}
        <AnimatePresence>
          {showModal && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl"
              >
                <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingId ? "Edit Staff Member" : "Add Staff Member"}
                  </h2>
                  <button onClick={resetForm} className="text-gray-400 hover:text-gray-600 p-1">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <form onSubmit={handleSave} className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Image Upload Sidebar */}
                    <div className="md:col-span-1">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Profile Photo</label>
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="relative w-full aspect-[3/4] rounded-xl overflow-hidden border-2 border-dashed border-gray-300 hover:border-blue-500 bg-gray-50 cursor-pointer flex flex-col items-center justify-center group transition-colors"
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
                            <ImageIcon className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                            <p className="text-sm text-gray-500 font-medium">Click to upload</p>
                            <p className="text-xs text-gray-400 mt-1">Portrait recommended</p>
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

                    {/* Details Column */}
                    <div className="md:col-span-2 space-y-5">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                          <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="e.g. Gizew Fetene"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Title/Role *</label>
                          <input
                            type="text"
                            required
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="e.g. Dean of Student Affairs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Page Group *</label>
                          <select
                            required
                            value={formData.pageGroup}
                            onChange={(e) => setFormData({ ...formData, pageGroup: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                          >
                            <option value="university_exec">University Executives</option>
                            <option value="student_union">Student Union</option>
                            <option value="student_services">Student Services</option>
                            <option value="dormitory">Dormitory Management</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
                          <input
                            type="text"
                            required
                            value={formData.department}
                            onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="e.g. Office of the Dean"
                            list="admin-departments-list"
                          />
                          <datalist id="admin-departments-list">
                            {departments.map((d) => (
                              <option key={d._id} value={d.name} />
                            ))}
                          </datalist>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Display Order</label>
                          <input
                            type="number"
                            value={formData.order}
                            onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="0"
                          />
                          <p className="text-xs text-gray-500 mt-1">Lower numbers appear first on the pages.</p>
                        </div>
                        <div className="flex items-center pt-6">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={formData.isActive}
                              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                            />
                            <span className="text-sm font-medium text-gray-700">Active (Visible on Site)</span>
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Background / Credentials *</label>
                        <textarea
                          required
                          rows="3"
                          value={formData.background}
                          onChange={(e) => setFormData({ ...formData, background: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                          placeholder="Academic and professional background..."
                        ></textarea>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Responsibility / Duties *</label>
                        <textarea
                          required
                          rows="3"
                          value={formData.responsibility}
                          onChange={(e) => setFormData({ ...formData, responsibility: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                          placeholder="Specific job duties and functions..."
                        ></textarea>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-5 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={uploading}
                      className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium shadow-sm transition-colors flex items-center gap-2 disabled:opacity-70"
                    >
                      {uploading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                      {uploading ? "Saving..." : "Save Profile"}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default LeadershipManager;
