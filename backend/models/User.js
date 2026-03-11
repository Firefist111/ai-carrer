const mongoose = require('mongoose');
const bcrypt = require('bcryptjs'); // bcrypt = library for hashing passwords securely

// ─── User Schema ─────────────────────────────────────────────
// Defines the structure of a User document in MongoDB.
// Each user has a name, email, and password.
const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true, // removes extra spaces from both ends
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,     // no two users can have the same email
        lowercase: true,  // "John@Email.com" becomes "john@email.com"
        trim: true,
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: 6,
    },
}, { timestamps: true }); // automatically adds createdAt and updatedAt fields

// ─── Pre-save Hook: Hash password before saving ─────────────
// This runs automatically BEFORE every save() call.
// Instead of storing "mypassword123" in the database (unsafe!),
// it stores a hashed version like "$2a$10$xK3..." (unreadable).
// This way, even if the database is hacked, passwords are safe.
userSchema.pre('save', async function () {
    // Only hash the password if it was changed (not on every save)
    if (!this.isModified('password')) return;
    const salt = await bcrypt.genSalt(10); // generate a random "salt" for extra security
    this.password = await bcrypt.hash(this.password, salt); // hash the password
});

// ─── Method: Compare password during login ───────────────────
// When a user logs in, we can't "un-hash" the stored password.
// Instead, we hash the entered password and compare the two hashes.
// bcrypt.compare() does this automatically.
userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
