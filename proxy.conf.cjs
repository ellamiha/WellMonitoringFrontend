const fs = require('node:fs');
module.exports = {
  '/api/**': {
    target: 'https://localhost:7068',
    changeOrigin: true,
    secure: true,
    ca: fs.readFileSync('.certs/localhost.pem'),
  },
};
