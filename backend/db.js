const store = {};
module.exports = {
  getUser: (email) => store[email],
  saveUser: (email, data) => {
    store[email] = { ...(store[email] || {}), ...data };
  },
};
