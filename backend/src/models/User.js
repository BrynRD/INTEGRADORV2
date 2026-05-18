// =============================================================================
// FILE: src/models/User.js
// PURPOSE: Sequelize model for the "users" table (authentication).
//
// SECURITY NOTES:
//   - The password_hash column is EXCLUDED from all queries by default.
//     This prevents accidentally leaking hashes in API responses.
//   - To read the hash (for login verification), explicitly include it:
//     User.findOne({ attributes: { include: ['passwordHash'] } })
//   - We use bcryptjs to hash passwords — NEVER compare plain text.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class User extends Model {
  // Instance method: return user data safe for API responses (no password)
  toSafeJSON() {
    const { passwordHash, ...safe } = this.toJSON();
    return safe;
  }
}

User.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    email: {
      type:      DataTypes.STRING(120),
      allowNull: false,
      unique:    true,
      validate:  { isEmail: true }
    },
    passwordHash: {   // DB column: password_hash
      type:      DataTypes.STRING(255),
      allowNull: false
      // NOTE: This field is excluded from defaultScope below
    },
    fullName: {       // DB column: full_name
      type:      DataTypes.STRING(150),
      allowNull: false
    },
    role: {
      type:         DataTypes.ENUM('admin', 'supervisor', 'operator'),
      allowNull:    false,
      defaultValue: 'operator'
    },
    isActive: {       // DB column: is_active
      type:         DataTypes.TINYINT,
      allowNull:    false,
      defaultValue: 1
    }
  },
  {
    sequelize,
    modelName:  'User',
    tableName:  'users',
    timestamps: true,

    // DEFAULT SCOPE: exclude passwordHash from all queries UNLESS explicitly requested.
    // This is a safety net — even if a developer forgets to exclude it, it won't leak.
    defaultScope: {
      attributes: { exclude: ['passwordHash'] }
    },

    // Named scope to USE when we actually need the hash (login verification only)
    scopes: {
      withPassword: {
        attributes: { include: ['passwordHash'] }
      }
    }
  }
);

module.exports = User;
