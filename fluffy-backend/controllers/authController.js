import mongoose from 'mongoose';
import User from '../models/userModel.js';
import crypto from 'node:crypto';
import { hashToken, unsubscribeToken } from '../utils/tokens.js';
import { config } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { signToken } from '../services/tokenService.js';
import { renderPasswordReset, sendEmail } from '../services/emailService.js';
import { checkCode, sendCode } from '../services/emailCodeService.js';
import { claimGuestOrders } from '../services/orderService.js';

const sendSession = (res, statusCode, user) => {
  res.status(statusCode).json({
    status: 'success',
    token: signToken(user._id),
    data: { user },
  });
};

/** Sends the sign-up code; a code sent less than a minute ago is still valid, so the cooldown is not an error here. */
async function sendSignupCode(user) {
  try {
    await sendCode(user.email, 'signup', user.name);
  } catch (err) {
    if (err.code !== 'CODE_COOLDOWN') throw err;
  }
}

const pending = (res, statusCode, email) =>
  res.status(statusCode).json({
    status: 'success',
    message: 'We sent a 6-digit code to your email. Enter it to finish creating your account.',
    data: { email, verificationRequired: true },
  });

/**
 * Public sign-up always creates a customer; staff roles can only be granted from the server.
 * The account stays unconfirmed (and cannot sign in) until the emailed code is entered.
 * Signing up again with an unconfirmed email simply updates the details and resends the code.
 */
export const signup = asyncHandler(async (req, res) => {
  const { name, email, password, phone, marketingEmails } = req.validated.body;
  let user = await User.findOne({ email });
  if (user?.isEmailVerified()) throw new AppError(409, 'An account with this email already exists. Sign in instead.');

  if (user) {
    Object.assign(user, { name, password, phone: phone || undefined, marketingEmails: Boolean(marketingEmails) });
    await user.save();
  } else {
    user = await User.create({ name, email, password, phone: phone || undefined, role: 'customer', emailVerified: false, marketingEmails: Boolean(marketingEmails) });
  }
  await sendSignupCode(user);
  pending(res, 201, email);
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const { email, code } = req.validated.body;
  const user = await User.findOne({ email });
  if (!user || user.isEmailVerified()) throw new AppError(400, 'This code has expired. Ask for a new one.', 'CODE_EXPIRED');
  await checkCode(email, 'signup', code);
  user.emailVerified = true;
  await user.save({ validateBeforeSave: false });
  // Orders placed as a guest with this email now belong to the account.
  await claimGuestOrders(user);
  sendSession(res, 200, user);
});

/** Answers the same way whether or not the email has an unconfirmed account. */
export const resendSignupCode = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.validated.body.email });
  if (user && !user.isEmailVerified()) await sendCode(user.email, 'signup', user.name);
  res.json({ status: 'success', message: 'If that email is waiting for a code, a new one is on its way.' });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.verifyPassword(password))) {
    throw new AppError(401, 'Incorrect email or password.');
  }
  if (!user.isEmailVerified()) {
    await sendSignupCode(user);
    throw new AppError(403, 'Please confirm your email first. We sent a 6-digit code to your inbox.', 'EMAIL_NOT_VERIFIED');
  }
  sendSession(res, 200, user);
});

export const updatePreferences = asyncHandler(async (req, res) => {
  req.user.marketingEmails = req.validated.body.marketingEmails;
  await req.user.save({ validateBeforeSave: false });
  res.json({ status: 'success', data: { user: req.user } });
});

/** One-click unsubscribe from the link in "new in" emails; works without signing in. */
export const unsubscribe = asyncHandler(async (req, res) => {
  const { u, t } = req.validated.body;
  const expected = Buffer.from(unsubscribeToken(u, config.jwtSecret));
  const given = Buffer.from(t);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    throw new AppError(400, 'This unsubscribe link is not valid.');
  }
  await User.updateOne({ _id: u }, { marketingEmails: false });
  res.json({ status: 'success', message: "You won't get emails about new pieces any more." });
});

export const getMe = (req, res) => {
  res.json({ status: 'success', data: { user: req.user } });
};

const GENERIC_RESET_MESSAGE = 'If an account with that email exists, a reset link is on its way.';

/** Always answers the same way, so the endpoint cannot be used to discover registered emails. */
export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.validated.body.email });
  if (user) {
    const resetToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });
    const resetUrl = `${config.frontendUrl}/reset-password/${resetToken}`;
    sendEmail({ to: user.email, ...renderPasswordReset(user.name, resetUrl) });
  }
  res.json({ status: 'success', message: GENERIC_RESET_MESSAGE });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    passwordResetToken: hashToken(req.validated.params.token),
    passwordResetExpires: mongoose.trusted({ $gt: new Date() }),
  });
  if (!user) throw new AppError(400, 'This reset link is invalid or has expired.');

  user.password = req.validated.body.password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  sendSession(res, 200, user);
});
