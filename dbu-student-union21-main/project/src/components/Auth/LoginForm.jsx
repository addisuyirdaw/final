import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, User, Lock, KeyRound } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { apiService } from "../../services/api";

export function LoginForm({ initialRegister = false }) {
  const [searchParams] = useSearchParams();
  const modeParam = searchParams.get("mode");
  const studentIdParam = searchParams.get("studentId") || searchParams.get("username") || "";
  const nameParam = searchParams.get("name") || "";
  const deptParam = searchParams.get("dept") || searchParams.get("department") || "";
  const yearParam = searchParams.get("year") || "";

  const [formData, setFormData] = useState({
    username: "",
    password: "",
  });
  const [institutions, setInstitutions] = useState([]);
  const [organizationUnits, setOrganizationUnits] = useState({});
  const [institutionCode, setInstitutionCode] = useState("DBU");
  const [institutionsLoading, setInstitutionsLoading] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showRegister, setShowRegister] = useState(initialRegister || modeParam === "register");
  const [registerData, setRegisterData] = useState({
    username: studentIdParam,
    password: "",
    confirmPassword: "",
    name: nameParam,
    department: deptParam,
    year: yearParam,
    phoneNumber: "",
    email: "",
    registrationData: {},
  });
  const selectedInstitution = institutions.find((institution) => institution.code === institutionCode);

  useEffect(() => {
    let active = true;
    const unitFields = (selectedInstitution?.registrationFields || []).filter(
      (field) => field.type === "organization_unit"
    );
    if (!selectedInstitution || unitFields.length === 0) {
      setOrganizationUnits({});
      return () => { active = false; };
    }

    Promise.all(unitFields.map(async (field) => {
      const response = await apiService.getPublicOrganizationUnits(
        selectedInstitution.code,
        field.organizationUnitType
      );
      return [field.key, response.organizationUnits || []];
    }))
      .then((entries) => {
        if (active) setOrganizationUnits(Object.fromEntries(entries));
      })
      .catch(() => {
        if (active) {
          setOrganizationUnits({});
          toast.error("Unable to load this institution's academic units");
        }
      });
    return () => { active = false; };
  }, [selectedInstitution]);

  useEffect(() => {
    let active = true;
    apiService.getPublicInstitutions()
      .then((response) => {
        if (!active) return;
        const available = response.institutions || [];
        setInstitutions(available);
        if (available.length && !available.some((institution) => institution.code === institutionCode)) {
          setInstitutionCode(available[0].code);
        }
      })
      .catch(() => {
        if (active) toast.error("Unable to load the institution list");
      })
      .finally(() => {
        if (active) setInstitutionsLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (studentIdParam || nameParam) {
      setRegisterData((prev) => ({
        ...prev,
        username: studentIdParam || prev.username,
        name: nameParam || prev.name,
        department: deptParam || prev.department,
        year: yearParam || prev.year,
      }));
    }
    if (initialRegister || modeParam === "register") {
      setShowRegister(true);
    }
  }, [studentIdParam, nameParam, deptParam, yearParam, initialRegister, modeParam]);

  const { login, register } = useAuth();

  const validateUsername = (username) => {
    const policy = selectedInstitution?.studentIdPolicy;
    if (!policy) return false;
    if (policy.minLength && username.length < policy.minLength) return false;
    if (policy.maxLength && username.length > policy.maxLength) return false;
    if (policy.format === "digits") return /^\d+$/.test(username);
    if (policy.format === "alphanumeric") return /^[a-z0-9]+$/i.test(username);
    if (policy.format === "regex") {
      try {
        return new RegExp(policy.pattern, policy.caseSensitive ? "" : "i").test(username);
      } catch {
        return false;
      }
    }
    return false;
  };

  const validatePassword = (password) => {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSymbols = /[!@#$%^&*(),.?":{}|<>]/.test(password);
    return (
      password.length >= minLength &&
      hasUpperCase &&
      hasLowerCase &&
      hasNumbers &&
      hasSymbols
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!validateUsername(formData.username)) {
        toast.error(
          "Username must start with 'dbu' followed by 6 to 8 digits (e.g., dbu10304058)"
        );
        setIsLoading(false);
        return;
      }

      // Don't validate password format during login - just check if it's not empty
      if (!formData.password || formData.password.length < 1) {
        toast.error("Please enter your password");
        setIsLoading(false);
        return;
      }

      const result = await login(formData.username, formData.password, institutionCode);

      if (result && result.isAdmin) {
        toast.success("Admin login successful");
      } else {
        toast.success("Login successful");
      }
      
      setTimeout(() => {
        window.location.href = "/";
      }, 500);
    } catch (error) {
      toast.error(error.message || "Invalid credentials");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!validateUsername(registerData.username)) {
        toast.error(
          "Username must start with 'dbu' followed by 6 to 8 digits (e.g., dbu10304058)"
        );
        setIsLoading(false);
        return;
      }

      if (!validatePassword(registerData.password)) {
        toast.error(
          "Password must be at least 8 characters with uppercase, lowercase, digit, and symbol"
        );
        setIsLoading(false);
        return;
      }

      if (registerData.password !== registerData.confirmPassword) {
        toast.error("Passwords do not match");
        setIsLoading(false);
        return;
      }

      if (!registerData.name) {
        toast.error("Please enter your full name");
        setIsLoading(false);
        return;
      }

      await register({
        institutionCode,
        username: registerData.username.trim().toLowerCase(),
        password: registerData.password,
        name: registerData.name.trim(),
        department: registerData.department.trim(),
        year: registerData.year,
        phoneNumber: registerData.phoneNumber.trim() || undefined,
        email: registerData.email.trim() || undefined,
        registrationData: registerData.registrationData,
      });
      toast.success("Registration successful");
      
      setTimeout(() => {
        window.location.href = "/";
      }, 500);
    } catch (error) {
      toast.error(error.message || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e) => {
    let { name, value } = e.target;
    if (name === "username") {
      value = value.toLowerCase();
    }
    if (showRegister) {
      setRegisterData((prev) => ({ ...prev, [name]: value }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-blue-50 px-4 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-md w-full space-y-8"
      >
        {/* Header */}
        <div className="text-center">
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="mx-auto w-24 h-24 flex items-center justify-center mb-5 p-2 rounded-full bg-white shadow-lg shadow-sky-500/10 border border-slate-100 ring-4 ring-sky-50/80"
          >
            <img
              src={selectedInstitution?.branding?.logoUrl || "/images/dblogo.png"}
              alt={`${selectedInstitution?.officialName || "TemariNet"} logo`}
              className="w-full h-full object-contain rounded-full hover:scale-105 transition-transform duration-300"
            />
          </motion.div>

          <div>
            <div className="inline-block text-xs font-extrabold px-3.5 py-1 rounded-full bg-sky-100 text-sky-800 uppercase tracking-wider mb-2 shadow-2xs">
              TEMARINET
            </div>
            <h2 className="text-3xl font-extrabold text-gray-900 mb-1">
              {showRegister
                ? `Register for ${selectedInstitution?.officialName || "TemariNet"}`
                : `Sign In to ${selectedInstitution?.officialName || "TemariNet"}`}
            </h2>
            <p className="text-gray-600 text-sm">
              {showRegister
                ? `Join ${selectedInstitution?.officialName || "your institution"} on TemariNet`
                : "Use your institution and student credentials"}
            </p>
          </div>
        </div>

        {/* Form */}
        <motion.form
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="space-y-6"
          onSubmit={showRegister ? handleRegister : handleSubmit}
        >
          <div>
            <label htmlFor="institutionCode" className="block text-sm font-medium text-gray-700 mb-2">
              Institution
            </label>
            <select
              id="institutionCode"
              value={institutionCode}
              onChange={(event) => setInstitutionCode(event.target.value)}
              disabled={institutionsLoading || institutions.length === 0 || isLoading}
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {institutions.map((institution) => (
                <option key={institution.code} value={institution.code}>
                  {institution.officialName}
                </option>
              ))}
            </select>
          </div>

          {/* Username */}
          <div>
            <label
              htmlFor="username"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                id="username"
                name="username"
                type="text"
                required
                maxLength={50}
                autoComplete="username"
                autoCapitalize="none"
                value={showRegister ? registerData.username : formData.username}
                onChange={handleInputChange}
                className="pl-10 w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder={selectedInstitution?.studentIdPolicy?.format === "regex"
                  ? `Student ID (${selectedInstitution.studentIdPolicy.pattern || "institution format"})`
                  : "Student ID"}
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {selectedInstitution?.studentIdPolicy?.minLength || selectedInstitution?.studentIdPolicy?.maxLength
                ? `Enter the student ID issued by ${selectedInstitution.officialName}.`
                : "Enter the student ID issued by your institution."}
            </p>
          </div>

          {/* Extra Fields for Registration */}
          {showRegister && (
            <>
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Full Name *
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={registerData.name}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                  placeholder="Your full name"
                />
              </div>

              {(selectedInstitution?.registrationFields || []).map((field) => (
                <div key={field.key}>
                  <label htmlFor={`registration-${field.key}`} className="block text-sm font-medium text-gray-700 mb-2">
                    {field.label}{field.required ? " *" : ""}
                  </label>
                  {field.type === "organization_unit" ? (
                    <select
                      id={`registration-${field.key}`}
                      required={field.required}
                      value={registerData.registrationData[field.key] || ""}
                      onChange={(event) => setRegisterData((prev) => ({
                        ...prev,
                        registrationData: { ...prev.registrationData, [field.key]: event.target.value },
                      }))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select {field.label}</option>
                      {(organizationUnits[field.key] || []).map((unit) => (
                        <option key={unit._id} value={unit._id}>{unit.name}</option>
                      ))}
                    </select>
                  ) : field.type === "select" ? (
                    <select
                      id={`registration-${field.key}`}
                      required={field.required}
                      value={registerData.registrationData[field.key] || ""}
                      onChange={(event) => setRegisterData((prev) => ({
                        ...prev,
                        registrationData: { ...prev.registrationData, [field.key]: event.target.value },
                      }))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select {field.label}</option>
                      {(field.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  ) : (
                    <input
                      id={`registration-${field.key}`}
                      type={field.type === "number" || field.type === "date" ? field.type : "text"}
                      required={field.required}
                      value={registerData.registrationData[field.key] || ""}
                      onChange={(event) => setRegisterData((prev) => ({
                        ...prev,
                        registrationData: { ...prev.registrationData, [field.key]: event.target.value },
                      }))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                </div>
              ))}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="department"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Department, program, or trade
                  </label>
                  <input
                    id="department"
                    name="department"
                    type="text"
                    value={registerData.department}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    placeholder="Enter your academic unit"
                  />
                </div>

                <div>
                  <label
                    htmlFor="year"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Year / level
                  </label>
                  <input
                    id="year"
                    name="year"
                    type="text"
                    maxLength={50}
                    value={registerData.year}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    placeholder="e.g. Year 2 or Level 3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="phoneNumber"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Phone Number
                  </label>
                  <input
                    id="phoneNumber"
                    name="phoneNumber"
                    type="tel"
                    value={registerData.phoneNumber}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    placeholder="+251-AAA-AAA-AAA"
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={registerData.email}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    placeholder="Email address"
                  />
                </div>
              </div>
            </>
          )}

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete={showRegister ? "new-password" : "current-password"}
                value={showRegister ? registerData.password : formData.password}
                onChange={handleInputChange}
                className="pl-10 pr-10 w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
            {showRegister && (
              <p className="mt-1 text-xs text-gray-500">
                Use at least 8 characters, including an uppercase letter, a lowercase letter, a number, and a symbol.
              </p>
            )}
          </div>

          {/* Confirm Password */}
          {showRegister && (
            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  value={registerData.confirmPassword}
                  onChange={handleInputChange}
                  className="pl-10 w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                  placeholder=" "
                />
              </div>
            </div>
          )}

          {/* Submit */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={isLoading || institutionsLoading || institutions.length === 0}
            className="w-full py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <div className="flex items-center justify-center">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                Loading...
              </div>
            ) : showRegister ? (
              "Register"
            ) : (
              "Login"
            )}
          </motion.button>

          {/* Footer */}
          <div className="flex items-center justify-between">
            {!showRegister && (
              <Link
                to="/forgot-password"
                className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center"
              >
                <KeyRound className="w-4 h-4 mr-1" />
                Forgot Password?
              </Link>
            )}
            <button
              type="button"
              onClick={() => setShowRegister(!showRegister)}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium ml-auto"
            >
              {showRegister
                ? "Already have an account? Login"
                : "Don't have an account? Register"}
            </button>
          </div>
        </motion.form>
      </motion.div>
    </div>
  );
}
