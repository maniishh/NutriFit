const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const emailService = require('../utils/emailService');
const {
  DEMO_PROFILE,
  DEMO_SESSION_TTL_MS,
  seedDemoData,
  resetDemoUser,
  deleteDemoSession
} = require('../utils/demoSeed');

const generateToken = (id, expiresIn = process.env.JWT_EXPIRE || '7d') => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn
  });
};

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  mobile: user.mobile,
  healthProfile: user.healthProfile,
  role: user.role,
  isDemo: Boolean(user.isDemo),
  demoExpiresAt: user.demoExpiresAt || null,
  lastLogin: user.lastLogin,
  preferences: user.preferences,
  profilePicture: user.profilePicture
});

const register = async (req, res) => {
  try {
    const { name, email, mobile, password, healthProfile } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email }, { mobile }] 
    });

    if (existingUser) {
      return res.status(400).json({ 
        message: 'User already exists with this email or mobile number' 
      });
    }

    // Create new user
    const user = new User({
      name,
      email,
      mobile,
      password,
      healthProfile,
      role: 'user',
      isDemo: false
    });

    await user.save();

    // Send welcome email
    emailService.sendWelcomeEmail(user).catch(err => {
      console.error("Welcome email failed:", err.message);
    });

    // Generate token
    const token = generateToken(user._id);

    // Remove password from response
    user.password = undefined;

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      message: 'Error registering user', 
      error: error.message 
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user and include password for comparison (never allow password login into demo sessions)
    const user = await User.findOne({ email, isDemo: { $ne: true } }).select('+password');

    if (!user || !(await user.correctPassword(password, user.password))) {
      return res.status(401).json({ 
        message: 'Invalid email or password' 
      });
    }

    if (!user.isActive) {
      return res.status(401).json({ 
        message: 'Account is deactivated. Please contact support.' 
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    // Remove password from response
    user.password = undefined;

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      message: 'Error logging in', 
      error: error.message 
    });
  }
};

const demoLogin = async (req, res) => {
  try {
    // Reuse an existing valid demo session if the caller already holds one
    const existingToken = req.header('Authorization')?.replace('Bearer ', '');
    if (existingToken) {
      try {
        const decoded = jwt.verify(existingToken, process.env.JWT_SECRET);
        const existingDemoUser = await User.findById(decoded.id).select('-password');
        if (
          existingDemoUser &&
          existingDemoUser.isDemo &&
          existingDemoUser.isActive &&
          (!existingDemoUser.demoExpiresAt || existingDemoUser.demoExpiresAt > new Date())
        ) {
          existingDemoUser.lastLogin = new Date();
          await existingDemoUser.save();
          return res.json({
            success: true,
            message: 'Demo session restored',
            token: existingToken,
            user: formatUserResponse(existingDemoUser)
          });
        }
      } catch (_) {
        // Ignore invalid/expired token and issue a fresh isolated demo session
      }
    }

    const demoSessionId = crypto.randomUUID();
    const demoExpiresAt = new Date(Date.now() + DEMO_SESSION_TTL_MS);
    const randomPassword = crypto.randomBytes(32).toString('hex');

    const demoUser = new User({
      name: DEMO_PROFILE.name,
      email: `demo-${demoSessionId}@demo.nutrifit.local`,
      mobile: DEMO_PROFILE.mobile,
      password: randomPassword,
      healthProfile: { ...DEMO_PROFILE.healthProfile },
      preferences: {
        notifications: { ...DEMO_PROFILE.preferences.notifications },
        units: DEMO_PROFILE.preferences.units
      },
      role: 'user',
      isActive: true,
      isDemo: true,
      demoSessionId,
      demoExpiresAt,
      lastLogin: new Date()
    });

    await demoUser.save();
    await seedDemoData(demoUser);

    const token = generateToken(demoUser._id, '24h');
    demoUser.password = undefined;

    res.status(201).json({
      success: true,
      message: 'Welcome to NutriFit Demo Mode!',
      token,
      user: formatUserResponse(demoUser)
    });
  } catch (error) {
    console.error('Demo login error:', error);
    res.status(500).json({
      message: 'Unable to start demo session right now. Please try again.',
      error: error.message
    });
  }
};

const resetDemo = async (req, res) => {
  try {
    if (!req.user?.isDemo) {
      return res.status(403).json({
        message: 'Demo reset is only available in Demo Mode'
      });
    }

    const demoUser = await User.findById(req.user.id);
    if (!demoUser || !demoUser.isDemo) {
      return res.status(404).json({ message: 'Demo session not found' });
    }

    await resetDemoUser(demoUser);

    res.json({
      success: true,
      message: 'Demo data has been restored to its original sample state',
      user: formatUserResponse(demoUser)
    });
  } catch (error) {
    console.error('Reset demo error:', error);
    res.status(500).json({
      message: 'Failed to reset demo session',
      error: error.message
    });
  }
};

const demoLogout = async (req, res) => {
  try {
    if (!req.user?.isDemo) {
      return res.status(403).json({
        message: 'Demo logout is only available in Demo Mode'
      });
    }

    await deleteDemoSession(req.user.id);

    res.json({
      success: true,
      message: 'Demo session ended and temporary data cleared'
    });
  } catch (error) {
    console.error('Demo logout error:', error);
    res.status(500).json({
      message: 'Failed to end demo session',
      error: error.message
    });
  }
};

const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      user: formatUserResponse(user)
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ 
      message: 'Error fetching profile', 
      error: error.message 
    });
  }
};

const updateProfile = async (req, res) => {
  try {
    const updates = { ...req.body };
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Protect immutable/privileged fields for all users
    delete updates.password;
    delete updates.role;
    delete updates.isActive;
    delete updates.isDemo;
    delete updates.demoSessionId;
    delete updates.demoExpiresAt;
    delete updates._id;

    // Protect identity fields in Demo Mode
    if (user.isDemo) {
      if (updates.email && updates.email.toLowerCase() !== user.email.toLowerCase()) {
        return res.status(403).json({
          message: 'Email changes are disabled in Demo Mode. Create an account to customize your identity.'
        });
      }
      if (updates.name !== undefined && updates.name !== user.name) {
        return res.status(403).json({
          message: 'Account name changes are disabled in Demo Mode. Create an account to personalize your profile.'
        });
      }
      if (updates.mobile !== undefined && updates.mobile !== user.mobile) {
        return res.status(403).json({
          message: 'Mobile number changes are disabled in Demo Mode. Create an account to personalize your profile.'
        });
      }
      delete updates.email;
      delete updates.name;
      delete updates.mobile;

      // Never enable email notifications for demo accounts
      if (updates.preferences?.notifications) {
        updates.preferences = {
          ...updates.preferences,
          notifications: {
            ...updates.preferences.notifications,
            email: false
          }
        };
      }
    } else {
      delete updates.email;
    }

    Object.assign(user, updates);
    if (updates.healthProfile) {
      user.markModified('healthProfile');
    }
    const savedUser = await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: formatUserResponse(savedUser)
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ 
      message: 'Error updating profile', 
      error: error.message 
    });
  }
};

const changePassword = async (req, res) => {
  try {
    if (req.user?.isDemo) {
      return res.status(403).json({
        message: 'Password changes are disabled in Demo Mode. Create your own account to manage credentials.'
      });
    }

    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Get user with password
    const user = await User.findById(userId).select('+password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check current password
    if (!(await user.correctPassword(currentPassword, user.password))) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ 
      message: 'Error changing password', 
      error: error.message 
    });
  }
};

module.exports = {
  register,
  login,
  demoLogin,
  resetDemo,
  demoLogout,
  getProfile,
  updateProfile,
  changePassword
};
