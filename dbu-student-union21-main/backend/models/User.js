const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// Define the User schema
const userSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			required: [true, "Please provide your name"],
			trim: true,
			maxlength: [50, "Name cannot be more than 50 characters"],
		},
		nameAm: {
			type: String,
			trim: true,
		},
		username: {
			type: String,
			required: [true, "Please provide a username"],
			unique: true,
			trim: true,
			lowercase: true,
			match: [
				/^dbu\d{6,8}$/i,
				"Username must start with dbu followed by 7 or 8 digits",
			],
		},
		email: {
			type: String,
			unique: true,
			sparse: true,
			trim: true,
			lowercase: true,
			match: [
				/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
				"Please provide a valid email",
			],
		},
		password: {
			type: String,
			required: [true, "Please provide a password"],
			minlength: [8, "Password must be at least 8 characters"],
			select: false,
		},
		isActive: {
			type: Boolean,
			default: true,
		},
		department: {
			type: String,
			trim: true,
			default: "",
		},
		year: {
			type: String,
			default: "",
		},
		isAdmin: {
			type: Boolean,
			default: false, // Default value set to false, can be set to true for admin users
		},
		role: {
			type: String,
			enum: [
				"student",
				"admin",
				"president",
				"council_president",
				"council_secretary",
				"clubs_coordinator",
				"club_coordinator",
				"club_admin",
				"club_leader",
				"academic_affairs",
				"system_admin",
				"campus_admin",
				"asmerach_committee",
				"electoral_admin"
			],
			default: "student",
		},
		managedCampus: {
			type: String,
			enum: [
				"Main Campus",
				"Asrat Woldeyes Health Science Campus",
				"Mehal Meda Campus",
				null
			],
			default: null,
		},
		clubId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Club",
		},
		isLocked: {
			type: Boolean,
			default: false,
		},
		isRestricted: {
			type: Boolean,
			default: false,
		},
		restrictionReason: {
			type: String,
			trim: true,
		},
		loginAttempts: {
			type: Number,
			default: 0,
		},
		lockUntil: Date,
		lastLogin: Date,
		joinedClubs: [{
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Club'
		}],
		votedElections: [{
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Election'
		}],
		profileImage: {
			type: String,
			default: 'https://images.pexels.com/photos/3763188/pexels-photo-3763188.jpeg?auto=compress&cs=tinysrgb&w=400'
		},
		// Persistent base64 backup of the uploaded avatar — used for self-healing on ephemeral filesystems
		profileImageData: { type: String, select: false }, // base64 encoded avatar
		profileImageName: { type: String },
		profileImageMimeType: { type: String },
		studentId: {
			type: String,
			sparse: true
		},
		phoneNumber: {
			type: String,
			trim: true
		},
		address: {
			type: String,
			trim: true
		},
		resetPasswordToken: String,
		resetPasswordExpire: Date,
	},
	{
		timestamps: true,
	}
);

// Pre-save middleware to hash password
userSchema.pre("save", async function (next) {
	if (!this.isModified("password")) return next();
	try {
		// Prevent double-hashing if password was already hashed before calling save()
		const isBcryptHash = /^\$2[abyx]?\$\d{1,2}\$[./A-Za-z0-9]{53}$/.test(this.password);
		if (isBcryptHash) {
			return next();
		}
		const salt = await bcrypt.genSalt(10);
		this.password = await bcrypt.hash(this.password, salt);
		next();
	} catch (error) {
		next(error);
	}
});

// Method to match password
userSchema.methods.matchPassword = async function (enteredPassword) {
	return await bcrypt.compare(enteredPassword, this.password);
};

// Static method to validate password against policy
userSchema.statics.validatePassword = function (password) {
	const PASSWORD_POLICY = {
		minLength: 8,
		requireUppercase: true,
		requireLowercase: true,
		requireDigit: true,
		requireSymbol: true,
		regex: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,
		message: 'Password must contain uppercase, lowercase, digit, and symbol'
	};

	if (!password) {
		return { valid: false, error: 'Password is required' };
	}

	if (password.length < PASSWORD_POLICY.minLength) {
		return { valid: false, error: `Password must be at least ${PASSWORD_POLICY.minLength} characters long` };
	}

	if (!PASSWORD_POLICY.regex.test(password)) {
		return { valid: false, error: PASSWORD_POLICY.message };
	}

	return { valid: true };
};

// Create the User model
const User = mongoose.model("User", userSchema);

module.exports = User;