require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const totpRoutes = require('./routes/totp');
const fido2Routes = require('./routes/fido2-simple'); // Version simplifiée

const app = express();
app.use(cors());
app.use(bodyParser.json());

app.use('/api/totp', totpRoutes);
app.use('/api/fido2', fido2Routes);

app.get('/', (req, res) => res.send('✅ MFA backend is running'));

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
