process.chdir('C:\\Users\\Ritik prajapati\\Desktop\\project\\kyroz-plus\\backend');
require('dotenv').config();

const mongoose = require('mongoose');
const { seedBlueprints } = require('./dist/services/blueprintSeeder.service');
const User = require('./dist/models/User').default;
const Dish = require('./dist/models/Dish').default;

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;

mongoose.connect(uri).then(async () => {
  const users = await User.find({ email: { $in: ['Aromaagro007@gmail.com', 'vijayshankarprajapati29@gmail.com'] } });
  for (const u of users) {
    console.log(`Re-seeding fixed blueprints for ${u.email}...`);
    await seedBlueprints(u._id);
    const count = await Dish.countDocuments({ userId: u._id });
    console.log(`Dishes for ${u.email}: ${count}`);
  }
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
