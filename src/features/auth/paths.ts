export const authApi = {
  login: '/api/auth/login',
  signup: '/api/auth/signup',
  resumeSignup: '/api/auth/signup/resume',
  completeProfile: '/api/auth/signup/profile',
  google: '/api/auth/oauth/google',
  logout: '/api/auth/logout',
  enrollAuthenticator: '/api/auth/mfa/enroll',
  verifyAuthenticator: '/api/auth/mfa/verify',
  sendInvitationCode: '/api/auth/invitations/code',
  verifyInvitationCode: '/api/auth/invitations/verify',
  connectSchoolLearner: '/api/auth/invitations/school-link',
} as const;
