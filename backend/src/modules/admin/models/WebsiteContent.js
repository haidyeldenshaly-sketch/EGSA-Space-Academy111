const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const defaultContent = {
  hero: {
    headline: 'Egyptian Space Agency',
    headlineHighlight: 'Shaping Tomorrow’s Space',
    eyebrow: 'Explore • Learn • Build • The Future',
    slogan: 'Egypt\nin space\nfor a brighter\nfuture',
    description:
      'The Egyptian Space Agency (EGSA) is dedicated to advancing space science, technology and innovation, while empowering the next generation of space professionals.',
    bgImage: '',
    bgVideo: '',
    primaryButton: {
      text: 'Explore Our Programs',
      url: '/programs',
    },
    secondaryButton: {
      text: 'Institutional Overview',
      url: '/about',
    },
    isVisible: true,
    status: 'published',
  },
  about: {
    title: 'About the Egyptian Space Agency',
    description:
      'Pioneering Egypt’s sovereign aerospace capabilities through advanced research, satellite development, and world-class educational initiatives.',
    mission: {
      title: 'To position Egypt as a leading space nation in the region',
      text: 'By developing human capital, fostering innovation, and enabling sustainable space programs.',
      ctaText: 'Explore EGSA Mandate',
      ctaUrl: '/about',
      image: '',
    },
    vision:
      'Egypt is a responsible user of outer space, able to carry out space missions that serve national development and security objectives and to take an active part in global space initiatives. Egypt will be capable of deep-space missions to explore and use space resources.',
    highlights: [
      { title: 'Established August 2019', text: 'Public economic authority under Law No. 3 of 2018', icon: 'fa-calendar-check', order: 1 },
      { title: 'Law No. 3 of 2018', text: 'Independent legal personality reporting to the President', icon: 'fa-landmark', order: 2 },
      { title: 'Peaceful Use of Space', text: 'Core institutional mandate and international cooperation', icon: 'fa-handshake', order: 3 },
      { title: 'Aerospace Quality (AQMS)', text: 'Aligned with international standard AS9100:2016', icon: 'fa-certificate', order: 4 },
    ],
    features: [
      { title: 'Training & Education', text: 'Building sovereign engineering skills for the next generation of space experts.', icon: 'fa-graduation-cap', order: 1 },
      { title: 'Research & Innovation', text: 'Advancing space science, satellite localization, and payload technology.', icon: 'fa-microchip', order: 2 },
      { title: 'Satellite Programs', text: 'Executing national Earth-observation and communication satellite missions.', icon: 'fa-satellite', order: 3 },
      { title: 'International Collaboration', text: 'Connecting Egypt to global space agencies and international aerospace bodies.', icon: 'fa-globe', order: 4 },
    ],
    isVisible: true,
    status: 'published',
  },
  programs: {
    title: 'SPACE TALENT & ACADEMY',
    subtitle: 'Orbital Engineering & Space Science Pathways',
    description:
      'The Egyptian Space Academy delivers hands-on aerospace curricula designed to cultivate sovereign space competencies—from introductory mission fundamentals to operational satellite flight control.',
    ctaBarTitle: 'Ready to chart your journey into space systems?',
    ctaBarSubtitle: 'Explore all educational and technical pathways with the interactive planetary course map.',
    ctaButtonText: 'Explore Planetary Course Map',
    ctaButtonUrl: '/programs',
    featuredPrograms: [
      {
        slug: 'space-fundamentals',
        title: 'Space Fundamentals',
        tagline: 'Explore the Foundations of Space Science and Technology',
        category: 'Introductory',
        duration: '2 days',
        planetSkin: 'earth',
        price: 700,
        order: 1,
      },
      {
        slug: 'space-systems',
        title: 'Space Systems Engineering',
        tagline: 'CubeSat Architecture, Subsystems, and Mission Analysis',
        category: 'Engineering',
        duration: '5 days',
        planetSkin: 'mars',
        price: 2400,
        order: 2,
      },
      {
        slug: 'can-sat',
        title: 'CanSat Design & Launch',
        tagline: 'Atmospheric Probe Integration, Sensors & Telemetry',
        category: 'Hands-on Lab',
        duration: '3 days',
        planetSkin: 'neptune',
        price: 1800,
        order: 3,
      },
      {
        slug: 'satellite-remote-sensing',
        title: 'Satellite Remote Sensing',
        tagline: 'Multispectral Imagery, Processing & Earth Observation',
        category: 'Earth Observation',
        duration: '4 days',
        planetSkin: 'europa',
        price: 3200,
        order: 4,
      },
    ],
    isVisible: true,
    status: 'published',
  },
  stats: {
    mode: 'automatic', // 'automatic' (live DB calculation) or 'manual'
    manualCounts: {
      students: 1250,
      programs: 24,
      instructors: 38,
      completedTrainings: 950,
    },
    customStats: [
      { label: 'Active Space Cadets', value: '1,200+', icon: 'fa-user-astronaut', order: 1 },
      { label: 'Specialized Courses', value: '24', icon: 'fa-book-atlas', order: 2 },
      { label: 'Aerospace Faculty', value: '35+', icon: 'fa-chalkboard-user', order: 3 },
      { label: 'Satellite Labs & Cleanrooms', value: '8', icon: 'fa-satellite-dish', order: 4 },
    ],
    isVisible: true,
    status: 'published',
  },
  news: [
    {
      id: 'news-1',
      title: 'EGSA Launches 2026 Space Engineering Summer Fellowship',
      excerpt: 'Intensive 8-week hands-on fellowship for undergraduate aerospace, communications, and computer engineering students.',
      content: 'The Egyptian Space Agency announces the launch of the 2026 Space Engineering Fellowship program at Egyptian Space City.',
      category: 'Fellowship',
      date: '2026-05-15',
      image: '',
      link: '/news',
      status: 'published',
      isFeatured: true,
      order: 1,
    },
    {
      id: 'news-2',
      title: 'Assembly, Integration and Testing (AIT) Center Welcomes University Delegations',
      excerpt: 'Over 300 engineering students visited the ISO-certified cleanroom and thermal vacuum facilities during the Space Week tour.',
      content: 'Undergraduate engineering delegations explored satellite development labs and testing chambers at Egyptian Space City.',
      category: 'Academy',
      date: '2026-04-20',
      image: '',
      link: '/news',
      status: 'published',
      isFeatured: true,
      order: 2,
    },
    {
      id: 'news-3',
      title: 'New CubeSat Telemetry and Ground Stations Course Registration Opens',
      excerpt: 'Official enrollment now active for the upcoming spring specialized satellite operations cohort.',
      content: 'Comprehensive curriculum covering VHF/UHF tracking, Doppler correction, and operational pass scheduling.',
      category: 'Announcement',
      date: '2026-04-01',
      image: '',
      link: '/programs',
      status: 'published',
      isFeatured: true,
      order: 3,
    },
  ],
  newsVisible: true,
  partners: [
    {
      id: 'partner-1',
      name: 'Egyptian Ministry of Higher Education and Scientific Research',
      category: 'Government & Academic',
      website: 'https://mohesr.gov.eg',
      logo: '',
      status: 'published',
      order: 1,
    },
    {
      id: 'partner-2',
      name: 'African Space Agency (AfSA)',
      category: 'Space Agency',
      website: 'https://au.int',
      logo: '',
      status: 'published',
      order: 2,
    },
    {
      id: 'partner-3',
      name: 'Cairo University — Faculty of Engineering',
      category: 'Academic Partner',
      website: 'https://eng.cu.edu.eg',
      logo: '',
      status: 'published',
      order: 3,
    },
    {
      id: 'partner-4',
      name: 'Ain Shams University — Aerospace Engineering',
      category: 'Academic Partner',
      website: 'https://eng.asu.edu.eg',
      logo: '',
      status: 'published',
      order: 4,
    },
  ],
  partnersVisible: true,
  gallery: [
    {
      id: 'gallery-1',
      title: 'Satellite Assembly & Testing Cleanroom',
      caption: 'Precision ISO-certified cleanroom facility for satellite flight hardware integration at Egyptian Space City.',
      type: 'image',
      url: '',
      thumbnailUrl: '',
      category: 'Facilities',
      isFeatured: true,
      status: 'published',
      order: 1,
    },
    {
      id: 'gallery-2',
      title: 'CubeSat Engineering Laboratory',
      caption: 'Space Academy participants assembling and validating educational CubeSat kit sub-systems.',
      type: 'image',
      url: '',
      thumbnailUrl: '',
      category: 'Training',
      isFeatured: true,
      status: 'published',
      order: 2,
    },
    {
      id: 'gallery-3',
      title: 'Electromagnetic Compatibility (EMC) Testing',
      caption: 'RF anechoic testing chamber ensuring satellite payload signal integrity and immunity.',
      type: 'image',
      url: '',
      thumbnailUrl: '',
      category: 'Testing',
      isFeatured: true,
      status: 'published',
      order: 3,
    },
  ],
  galleryVisible: true,
  contact: {
    address: 'Middle Ring Road, KM, New Cairo, Egypt',
    email: 'info@egsa.gov.eg',
    supportEmail: 'academy-support@egsa.gov.eg',
    phone1: '+20221297950, 994',
    phone2: '+20221297993',
    workingHours: 'Sunday – Thursday: 8:30 AM – 3:30 PM (Cairo Time)',
    socialLinks: {
      facebook: 'https://www.facebook.com/EgyptianSpaceAgency',
      twitter: 'https://x.com/EgSpaceAgency',
      linkedin: 'https://www.linkedin.com/company/egyptian-space-agency',
      youtube: 'https://www.youtube.com/@EgyptianSpaceAgency',
      instagram: '',
    },
    footerDescription:
      'The Egyptian Space Agency (EGSA) was established under Law No. 3 of 2018 as a public economic authority dedicated to sovereign space science, satellite localization, and aerospace talent cultivation.',
    isVisible: true,
    status: 'published',
  },
};

const sectionItemSchema = new mongoose.Schema(
  {
    hero: { type: mongoose.Schema.Types.Mixed, default: () => ({ ...defaultContent.hero }) },
    about: { type: mongoose.Schema.Types.Mixed, default: () => ({ ...defaultContent.about }) },
    programs: { type: mongoose.Schema.Types.Mixed, default: () => ({ ...defaultContent.programs }) },
    stats: { type: mongoose.Schema.Types.Mixed, default: () => ({ ...defaultContent.stats }) },
    news: { type: [mongoose.Schema.Types.Mixed], default: () => [...defaultContent.news] },
    newsVisible: { type: Boolean, default: true },
    partners: { type: [mongoose.Schema.Types.Mixed], default: () => [...defaultContent.partners] },
    partnersVisible: { type: Boolean, default: true },
    gallery: { type: [mongoose.Schema.Types.Mixed], default: () => [...defaultContent.gallery] },
    galleryVisible: { type: Boolean, default: true },
    contact: { type: mongoose.Schema.Types.Mixed, default: () => ({ ...defaultContent.contact }) },
  },
  { _id: false }
);

const websiteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'homepage', index: true },
    draft: { type: sectionItemSchema, default: () => ({ ...defaultContent }) },
    published: { type: sectionItemSchema, default: () => ({ ...defaultContent }) },
    version: { type: Number, default: 1 },
    lastSavedAt: { type: Date, default: Date.now },
    lastSavedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date, default: Date.now },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

websiteContentSchema.statics.getOrCreateSingleton = async function () {
  let doc = await this.findOne({ key: 'homepage' });
  if (!doc) {
    doc = await this.create({
      key: 'homepage',
      draft: JSON.parse(JSON.stringify(defaultContent)),
      published: JSON.parse(JSON.stringify(defaultContent)),
      version: 1,
      lastSavedAt: new Date(),
      publishedAt: new Date(),
    });
  }
  return doc;
};

const conn = getAdminConn();
module.exports = conn.models.WebsiteContent || conn.model('WebsiteContent', websiteContentSchema);

