const express = require("express");
const pool = require("./db");
const validator = require("validator");
require("dotenv").config();

const app = express();
app.use(express.json());
app.use(express.static("public"));

app.use((req, res, next) => {
  const time = new Date().toISOString();
  console.log(`[${time}] ${req.method} ${req.url}`);
  next();
});

function validateInput(email, phone) {
  if (!email && !phone) {
    return "Email or phonenumber must be provided";
  }

  if (email && !validator.isEmail(email)) {
    return "Invalid email format";
  }

  if (phone && !validator.isNumeric(phone.toString())) {
    return "Phone number must contain only digits";
  }

  if (phone && phone.toString().length < 6) {
    return "Phone number too short";
  }

  return null;
}


async function findContacts(email, phone) {
  const { rows } = await pool.query(
    `SELECT * FROM Contact
     WHERE email = $1 OR phonenumber = $2`,
    [email, phone]
  );
  return rows;
}

async function getLinkedGroup(primaryId) {
  const { rows } = await pool.query(
    `SELECT * FROM Contact
     WHERE id = $1 OR linkedId = $1`,
    [primaryId]
  );
  return rows;
}

function getPrimaryContact(contacts) {
  return contacts.reduce((oldest, current) =>
    new Date(current.createdat) < new Date(oldest.createdat)
      ? current
      : oldest
  );
}

async function mergePrimaries(primary, contacts) {
  for (const c of contacts) {
    if (c.id !== primary.id && c.linkprecedence === "primary") {
      console.log(`Merging contact ${c.id} → primary ${primary.id}`);

      await pool.query(
        `UPDATE Contact
         SET linkedId=$1, linkPrecedence='secondary'
         WHERE id=$2`,
        [primary.id, c.id]
      );
    }
  }
}

app.post("/identify", async (req, res) => {
  const { email = null, phonenumber = null } = req.body;

  // validation
  const error = validateInput(email, phonenumber);
  if (error) {
    console.log("Validation error:", error);
    return res.status(400).json({ error });
  }

  try {
    const matches = await findContacts(email, phonenumber);

    if (matches.length === 0) {
      const insert = await pool.query(
        `INSERT INTO Contact (email, phonenumber, linkPrecedence)
         VALUES ($1,$2,'primary')
         RETURNING *`,
        [email, phonenumber]
      );

      console.log("Created new primary contact");

      const contact = insert.rows[0];

      return res.json({
        contact: {
          primaryContatctId: contact.id,
          emails: email ? [email] : [],
          phonenumbers: phonenumber ? [phonenumber] : [],
          secondaryContactIds: []
        }
      });
    }

    let primary = getPrimaryContact(matches);

    await mergePrimaries(primary, matches);

    const exists = matches.some(
      c => c.email === email && c.phonenumber === phonenumber
    );

    if (!exists && (email || phonenumber)) {
      console.log("Adding secondary contact");

      await pool.query(
        `INSERT INTO Contact (email, phonenumber, linkedId, linkPrecedence)
         VALUES ($1,$2,$3,'secondary')`,
        [email, phonenumber, primary.id]
      );
    }

    const linked = await getLinkedGroup(primary.id);

    const emails = [...new Set(linked.map(c => c.email).filter(Boolean))];
    const phones = [...new Set(linked.map(c => c.phonenumber).filter(Boolean))];

    const secondaryIds = linked
      .filter(c => c.linkprecedence === "secondary")
      .map(c => c.id);

    res.json({
      contact: {
        primaryContatctId: primary.id,
        emails,
        phonenumbers: phones,
        secondaryContactIds: secondaryIds
      }
    });

  } catch (err) {
    console.error("Server error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.listen(process.env.PORT, () =>
  console.log(`Server running on port ${process.env.PORT}`)
);