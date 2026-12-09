const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const User = require("./models/users");

async function migrateUsers() {

    try {

        await mongoose.connect(process.env.MONGO_URI);

        console.log("Connected to MongoDB.");

        const filePath = path.join(__dirname, "users.json");

        const data = fs.readFileSync(filePath, "utf8");

        const oldUsers = JSON.parse(data);

        let migrated = 0;
        let skipped = 0;

        for (const oldUser of oldUsers) {

            const existingUser = await User.findOne({
                email: oldUser.email.toLowerCase()
            });

            if (existingUser) {
                console.log("Skipped:", oldUser.email);
                skipped++;
                continue;
            }

            const newUser = new User({
                name: oldUser.name,
                email: oldUser.email.toLowerCase(),
                password: oldUser.password,
                legacyId: oldUser.id
            });

            await newUser.save();

            console.log("Migrated:", oldUser.email);

            migrated++;
        }

        console.log("--------------------------------");
        console.log("Migration completed!");
        console.log("Migrated users:", migrated);
        console.log("Skipped users:", skipped);
        console.log("--------------------------------");

    } catch (error) {

        console.error("Migration error:", error);

    } finally {

        await mongoose.disconnect();

    }
}

migrateUsers();
