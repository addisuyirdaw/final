const mongoose = require('mongoose');

const brandingSchema = new mongoose.Schema(
  {
    primaryColor: {
      type: String,
      trim: true,
      match: [/^#(?:[0-9a-fA-F]{3}){1,2}$/, 'Primary color must be a hex color'],
    },
    secondaryColor: {
      type: String,
      trim: true,
      match: [/^#(?:[0-9a-fA-F]{3}){1,2}$/, 'Secondary color must be a hex color'],
    },
    logoUrl: {
      type: String,
      trim: true,
    },
    faviconUrl: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const studentIdPolicySchema = new mongoose.Schema(
  {
    format: {
      type: String,
      enum: ['regex', 'digits', 'alphanumeric'],
      default: 'regex',
    },
    pattern: {
      type: String,
      trim: true,
    },
    minLength: {
      type: Number,
      min: 1,
    },
    maxLength: {
      type: Number,
      min: 1,
    },
    caseSensitive: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const registrationFieldSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z][a-z0-9_]{0,49}$/, 'Registration field keys must be simple identifiers'],
    },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['text', 'select', 'number', 'date', 'organization_unit'],
      default: 'text',
    },
    required: { type: Boolean, default: false },
    options: [{ type: String, trim: true }],
    organizationUnitType: {
      type: String,
      enum: ['campus', 'college', 'faculty', 'school', 'department', 'program', 'tvet_trade'],
    },
  },
  { _id: false }
);

const institutionSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Institution code is required'],
      trim: true,
      uppercase: true,
      unique: true,
      maxlength: [20, 'Institution code cannot exceed 20 characters'],
      match: [/^[A-Z0-9][A-Z0-9_-]*$/, 'Institution code contains invalid characters'],
    },
    slug: {
      type: String,
      required: [true, 'Institution slug is required'],
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: [100, 'Institution slug cannot exceed 100 characters'],
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Institution slug must be URL-safe'],
    },
    officialName: {
      type: String,
      required: [true, 'Official institution name is required'],
      trim: true,
      maxlength: [200, 'Official institution name cannot exceed 200 characters'],
    },
    institutionType: {
      type: String,
      required: [true, 'Institution type is required'],
      enum: ['university', 'college', 'tvet'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    branding: {
      type: brandingSchema,
      default: () => ({}),
    },
    studentIdPolicy: {
      type: studentIdPolicySchema,
      default: () => ({}),
    },
    registrationFields: {
      type: [registrationFieldSchema],
      default: [],
    },
  },
  { timestamps: true }
);

institutionSchema.pre('validate', function validateRegistrationFields() {
  const keys = this.registrationFields.map((field) => field.key);
  if (new Set(keys).size !== keys.length) {
    this.invalidate('registrationFields', 'Registration field keys must be unique');
  }
});

studentIdPolicySchema.pre('validate', function validateStudentIdPolicy() {
  if (this.minLength && this.maxLength && this.minLength > this.maxLength) {
    this.invalidate('minLength', 'Student ID minimum length cannot exceed maximum length');
  }
  if (this.format === 'regex') {
    if (!this.pattern) {
      this.invalidate('pattern', 'A pattern is required for regex student ID policies');
    } else {
      try {
        new RegExp(this.pattern);
      } catch {
        this.invalidate('pattern', 'Student ID pattern must be a valid regular expression');
      }
    }
  }
});

module.exports = mongoose.model('Institution', institutionSchema);
