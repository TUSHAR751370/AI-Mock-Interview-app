const mongoose = require("mongoose");

const SkillAssessmentItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    proficiency: { type: Number, min: 1, max: 5, required: true }, // 1=Beginner .. 5=Expert
  },
  { _id: false }
);

const ReadinessSnapshotSchema = new mongoose.Schema({
  overallScore: { type: Number, required: true },
  category: {
    type: String,
    enum: ["Placement Ready", "High Potential Candidate", "Needs Improvement"],
    required: true,
  },
  componentScores: {
    interviewScore: { type: Number, default: 0 },
    resumeScore: { type: Number, default: 0 },
    skillScore: { type: Number, default: 0 },
  },
  interviewsCount: { type: Number, default: 0 },
  weakTechnicalAreas: { type: [String], default: [] },
  communicationGaps: { type: [String], default: [] },
  missingIndustrySkills: { type: [String], default: [] },
  topRecommendation: { type: String, default: "" },
  recordedAt: { type: Date, default: Date.now },
});

const ReadinessProfileSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
  },
  candidateType: {
    type: String,
    enum: ["fresher", "internship", "experienced"],
    default: "fresher",
  },
  targetRole: { type: String, default: "Full-Stack Developer" },
  skillsAssessment: { type: [SkillAssessmentItemSchema], default: [] },
  scoringRules: {
    interviewWeight: { type: Number, default: 0.45 },
    resumeWeight: { type: Number, default: 0.25 },
    skillWeight: { type: Number, default: 0.3 },
    placementReadyThreshold: { type: Number, default: 78 },
    highPotentialThreshold: { type: Number, default: 58 },
  },
  latestEvaluation: {
    overallScore: { type: Number, default: 0 },
    category: {
      type: String,
      enum: ["Placement Ready", "High Potential Candidate", "Needs Improvement"],
      default: "Needs Improvement",
    },
    componentScores: {
      interviewScore: { type: Number, default: 0 },
      resumeScore: { type: Number, default: 0 },
      skillScore: { type: Number, default: 0 },
    },
    weakTechnicalAreas: { type: [String], default: [] },
    communicationGaps: { type: [String], default: [] },
    missingIndustrySkills: { type: [String], default: [] },
    roadmap: {
      summary: { type: String, default: "" },
      technologies: [
        {
          name: String,
          priority: String,
          reason: String,
        },
      ],
      projects: [
        {
          title: String,
          description: String,
          skillsCovered: [String],
        },
      ],
      certifications: [
        {
          name: String,
          provider: String,
          reason: String,
        },
      ],
      interviewTopics: [
        {
          topic: String,
          difficulty: String,
          reason: String,
        },
      ],
    },
    evaluatedAt: { type: Date },
  },
  history: { type: [ReadinessSnapshotSchema], default: [] },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.ReadinessProfile || mongoose.model("ReadinessProfile", ReadinessProfileSchema);
