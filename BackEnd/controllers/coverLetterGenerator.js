const CoverLetter = require("../models/CoverLetter");
const User = require("../models/User");
const fs = require("fs/promises");
const fsSync = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();

exports.coverLetterBuilder = async (req, res) => {
  try {
    const requiredFields = ["userId", "name", "email", "phone", "jobTitle", "company", "content"];
    const missingFields = requiredFields.filter((field) => !req.body[field]);
    if (missingFields.length > 0) {
      return res.status(400).json({ error: "Missing required fields", missingFields });
    }

    const {
      userId, name, email, phone,
      streetAddress = "", city = "", postalCode = "",
      jobTitle, company, companyAddress = "", companyCity = "", companyPostalCode = "",
      date = "", attachments = "", content,
    } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (content.length > 5000) return res.status(400).json({ error: "Content is too long (max 5000 characters)" });

    const outputDir = path.join(__dirname, "cover_letters");
    await fs.mkdir(outputDir, { recursive: true });

    const fileId = uuidv4().substring(0, 8);
    const filename = `cover_letter_${userId}_${fileId}`;
    const outputPath = path.join(outputDir, `${filename}.pdf`);

    // Generate PDF using pdfkit
    const doc = new PDFDocument({ margin: 72, size: 'A4' }); // 1 inch margins
    const writeStream = fsSync.createWriteStream(outputPath);
    doc.pipe(writeStream);

    doc.font('Helvetica');
    doc.fontSize(11);

    // Sender's address
    doc.text(name);
    if (streetAddress) doc.text(streetAddress);
    if (city || postalCode) doc.text(`${city}, ${postalCode}`.replace(/^, | , $/g, ''));
    doc.text(phone);
    doc.fillColor('blue').text(email, { link: `mailto:${email}` }).fillColor('black');
    doc.moveDown(1);

    // Date
    const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    doc.text(date || today, { align: 'right' });
    doc.moveDown(1);

    // Recipient's address
    doc.text(company);
    if (companyAddress) doc.text(companyAddress);
    if (companyCity || companyPostalCode) doc.text(`${companyCity}, ${companyPostalCode}`.replace(/^, | , $/g, ''));
    doc.moveDown(1.5);

    // Salutation
    doc.text("Dear Hiring Manager,");
    doc.moveDown(1);

    // Content
    const paragraphs = content.split(/\n\n+/);
    paragraphs.forEach(para => {
        doc.text(para.replace(/\n/g, ' '));
        doc.moveDown(1);
    });

    if (attachments) {
        doc.text(`Attachments: ${attachments}`);
        doc.moveDown(1);
    }

    // Sign-off
    doc.text("Sincerely,");
    doc.moveDown(3);
    doc.text(name);

    doc.end();

    writeStream.on('finish', async () => {
      try {
        const newCoverLetter = new CoverLetter({ user: userId, pdfPath: outputPath, createdAt: new Date() });
        await newCoverLetter.save();
        user.coverLetters.push(newCoverLetter._id);
        await user.save();
        res.download(outputPath, `${filename}.pdf`);
      } catch (err) {
        res.status(500).json({ error: "Failed to save cover letter to DB" });
      }
    });

    writeStream.on('error', (err) => {
      res.status(500).json({ error: "Failed to generate PDF file" });
    });

  } catch (error) {
    console.error("Error generating cover letter:", error);
    res.status(500).json({ error: "Failed to generate PDF", details: error.message });
  }
};
