const Resume = require("../models/Resume");
const User = require("../models/User");
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
require("dotenv").config();

exports.resumeBuilder = async (req, res) => {
    try {
        const { 
            userId, name, email, phone, 
            portfolio = "", github = "", linkedin = "", codingProfiles = [],
            education = [], additionalActivities = [],
            skills = { programmingLanguages: [], softwareDevelopment: [], webTechnologies: [], databasesAndTools: [] },
            projects = [], experience = [], achievements = []
        } = req.body;

        if (!userId || !name || !email || !phone) {
            return res.status(400).json({ error: "Basic information is required" });
        }
        if (!skills.programmingLanguages.length || !projects.length || !education.length) {
            return res.status(400).json({ error: "Skills, projects, and education are required" });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        
        const outputDir = path.join(__dirname, "resumes");
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }
        const outputPath = path.join(outputDir, `resume_${userId}_${Date.now()}.pdf`);
        const writeStream = fs.createWriteStream(outputPath);
        
        doc.pipe(writeStream);

        // --- Header ---
        doc.font('Helvetica-Bold').fontSize(24).text(name, { align: 'center' });
        doc.moveDown(0.2);
        doc.font('Helvetica').fontSize(10).text(`${email} | ${phone}`, { align: 'center' });
        
        let links = [];
        if (portfolio) links.push(`Portfolio: ${portfolio}`);
        if (github) links.push(`GitHub: ${github}`);
        if (linkedin) links.push(`LinkedIn: ${linkedin}`);
        codingProfiles.forEach(p => {
            if (p.platform && p.link) links.push(`${p.platform}: ${p.link}`);
        });

        if (links.length) {
            doc.moveDown(0.2);
            doc.fontSize(9).fillColor('blue');
            doc.text(links.join(' | '), { align: 'center' });
            doc.fillColor('black');
        }
        doc.moveDown();

        const addSectionTitle = (title) => {
            doc.moveDown(0.5);
            doc.font('Helvetica-Bold').fontSize(14).fillColor('#0066cc').text(title.toUpperCase());
            doc.moveTo(doc.x, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor('#0066cc').stroke();
            doc.moveDown(0.5);
            doc.fillColor('black');
        };

        // --- Education ---
        if (education.length) {
            addSectionTitle("Education");
            education.forEach(edu => {
                doc.font('Helvetica-Bold').fontSize(12).text(edu.institution, { continued: true });
                doc.font('Helvetica').text(`  (${edu.duration})`, { align: 'right' });
                doc.font('Helvetica-Oblique').fontSize(11).text(edu.degree);
                doc.font('Helvetica').fontSize(10).text(`${edu.gpaLabel || "GPA"}: ${edu.gpa}${edu.scale ? `/${edu.scale}` : ''}`);
                doc.moveDown(0.5);
            });
        }

        // --- Additional Activities ---
        if (additionalActivities.length) {
            addSectionTitle("Additional Activities");
            additionalActivities.forEach(act => {
                doc.font('Helvetica-Bold').fontSize(11).text(act.title, { continued: true });
                doc.font('Helvetica').text(` (${act.period})`);
                doc.fontSize(10).text(`• ${act.description}`, { indent: 15 });
                doc.moveDown(0.3);
            });
        }

        // --- Skills ---
        addSectionTitle("Skills");
        doc.font('Helvetica').fontSize(10);
        if (skills.programmingLanguages.length) {
            doc.font('Helvetica-Bold').text('Programming Languages: ', { continued: true })
               .font('Helvetica').text(skills.programmingLanguages.join(', '));
        }
        if (skills.softwareDevelopment.length) {
            doc.font('Helvetica-Bold').text('Software Development: ', { continued: true })
               .font('Helvetica').text(skills.softwareDevelopment.join(', '));
        }
        if (skills.webTechnologies.length) {
            doc.font('Helvetica-Bold').text('Web Technologies: ', { continued: true })
               .font('Helvetica').text(skills.webTechnologies.join(', '));
        }
        if (skills.databasesAndTools.length) {
            doc.font('Helvetica-Bold').text('Databases & Tools: ', { continued: true })
               .font('Helvetica').text(skills.databasesAndTools.join(', '));
        }

        // --- Projects ---
        if (projects.length) {
            addSectionTitle("Projects");
            projects.forEach(proj => {
                doc.font('Helvetica-Bold').fontSize(12).text(proj.title, { continued: true });
                if (proj.technologies) {
                    doc.font('Helvetica-Oblique').fontSize(10).text(`  |  ${proj.technologies}`);
                } else {
                    doc.text(" ");
                }
                if (proj.link) {
                    doc.fontSize(9).fillColor('blue').text(proj.link).fillColor('black');
                }
                doc.font('Helvetica').fontSize(10);
                if (Array.isArray(proj.description)) {
                    proj.description.forEach(desc => doc.text(`•  ${desc}`, { indent: 15 }));
                } else if (typeof proj.description === 'string') {
                    doc.text(`•  ${proj.description}`, { indent: 15 });
                }
                doc.moveDown(0.5);
            });
        }

        // --- Experience ---
        if (experience.length) {
            addSectionTitle("Experience");
            experience.forEach(exp => {
                if (typeof exp === 'string') {
                    doc.font('Helvetica').fontSize(10).text(`•  ${exp}`, { indent: 15 });
                } else {
                    doc.font('Helvetica-Bold').fontSize(12).text(exp.title, { continued: true });
                    doc.font('Helvetica').fontSize(10).text(`   ${exp.company} | ${exp.period}`, { align: 'right' });
                    if (exp.description) {
                        const bulletPoints = exp.description.split('. ').filter(p => p.trim());
                        bulletPoints.forEach(point => doc.text(`•  ${point.trim()}`, { indent: 15 }));
                    }
                }
                doc.moveDown(0.5);
            });
        }

        // --- Achievements ---
        if (achievements.length) {
            addSectionTitle("Achievements");
            achievements.forEach(ach => {
                doc.font('Helvetica').fontSize(10).text(`•  ${ach}`, { indent: 15 });
            });
        }

        doc.end();

        writeStream.on('finish', async () => {
            try {
                const newResume = new Resume({ user: userId, pdfPath: outputPath });
                await newResume.save();
                user.resumes.push(newResume._id);
                await user.save();
                res.download(outputPath, "resume.pdf");
            } catch (error) {
                console.error("Error saving resume to DB:", error);
                res.status(500).json({ error: "Failed to save resume" });
            }
        });

        writeStream.on('error', (err) => {
            console.error("File write error:", err);
            res.status(500).json({ error: "Failed to generate PDF file" });
        });

    } catch (error) {
        console.error("Error in resumeBuilder:", error);
        res.status(500).json({ error: error.message });
    }
};
