export const bootstrapSuperadmin = async (store, { email, password }) => {
  if (!email || !password) return false;
  const existing = await store.findUserByEmail(email);
  if (existing) return false;
  await store.createUser({ name: 'Superadmin Michelada', email, password, role: 'SUPERADMIN' });
  return true;
};
