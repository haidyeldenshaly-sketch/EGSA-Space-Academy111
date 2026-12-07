/**
 * EGSA Space Technology Portal — Official Recorded Courses & Certificates Integration
 * 
 * Source: https://egsa-space-technology-portal.com/
 * This configuration holds verified publicly accessible information from the external recorded courses portal.
 * All external links open securely in new tabs without modifying or downloading external assets.
 */

export const RECORDED_PORTAL_CONFIG = {
  baseUrl: 'https://egsa-space-technology-portal.com',
  coursesUrl: 'https://egsa-space-technology-portal.com/courses/',
  certificatesUrl: 'https://egsa-space-technology-portal.com/certificates/',
  pricingUrl: 'https://egsa-space-technology-portal.com/pricing/2',
  loginUrl: 'https://egsa-space-technology-portal.com/account/login',
  scholarshipsUrl: 'https://egsa-space-technology-portal.com/pages/scholarships',
  brochuresUrl: 'https://egsa-space-technology-portal.com/pages/brochures/',
  partnershipsUrl: 'https://egsa-space-technology-portal.com/pages/partner',
  contactUrl: 'https://egsa-space-technology-portal.com/pages/contact-us',
};

export const RECORDED_CERTIFICATES = [
  {
    id: 'ssts',
    code: 'SSTS',
    title: 'Certified Space Science And Technology Supervisor',
    credential: 'SSTS Certificate',
    duration: 'Multi-Course Specialized Track',
    level: 'Supervisor / Systems Level',
    url: 'https://egsa-space-technology-portal.com/certificates/certified-space-science-and-technology-supervisor/',
    badge: 'System-Level Certification',
    description:
      'Offers a comprehensive systems engineering view of space missions: design & analysis of satellite subsystems, performance evaluation, launch vehicle allocation, and mission lifecycle costing.',
    keySkills: ['Space Mission Architecture', 'Subsystems Analysis', 'Orbital Mechanics', 'Mission Cost Modeling'],
  },
  {
    id: 'sts',
    code: 'STS',
    title: 'Certified Space Technology Specialist',
    credential: 'STS Certificate',
    duration: 'Subsystems Deep-Dive Track',
    level: 'Specialist / Engineering Level',
    url: 'https://egsa-space-technology-portal.com/certificates/certified-space-technology-specialist/',
    badge: 'Hardware & Engineering Track',
    description:
      'Deep technical mastery of satellite subsystems including thermal control, electrical power subsystems (EPS), mechanical structure analysis, attitude determination (ADCS), and communications.',
    keySkills: ['Thermal Desktop', 'ANSYS Mechanical', 'Power Budgets', 'ADCS FreeFlyer'],
  },
  {
    id: 'socms',
    code: 'SOCMS',
    title: 'Certified Space Operation Control & Management Specialist',
    credential: 'SOCMS Certificate',
    duration: 'Flight Operations Track',
    level: 'Operations / Mission Control',
    url: 'https://egsa-space-technology-portal.com/certificates/certified-space-operation-control--management-specialist/',
    badge: 'Mission Control Track',
    description:
      'Provides operational expertise for ground receiving stations, telemetry tracking and command (TT&C), real-time mission control center (MCC) workflows, and flight telemetry analysis.',
    keySkills: ['Ground Station Telemetry', 'Mission Control Center (MCC)', 'Flight Software', 'Pass Planning'],
  },
];

export const RECORDED_COURSES = [
  {
    slug: 'introduction-to-space-engineering-and-satellite-mission',
    title: 'Introduction to Space Engineering and Satellite Mission',
    category: 'Foundations & Systems',
    level: 'Foundational',
    duration: 'Self-Paced Video Modules',
    software: 'Mission Architecture Frameworks',
    description:
      'System-level understanding of space mission architecture, payload trade-offs, launch vehicle requirements, and orbital design.',
    url: 'https://egsa-space-technology-portal.com/courses/introduction-to-space-engineering-and-satellite-mission',
    featured: true,
  },
  {
    slug: 'satellite-attitude-determination-and-control-subsystem',
    title: 'Satellite Attitude Determination & Control Subsystem (ADCS)',
    category: 'Satellite Subsystems',
    level: 'Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'FreeFlyer Software',
    description:
      'Attitude kinematics, reaction wheels, magnetorquers, star trackers, and high-precision spacecraft pointing using FreeFlyer software.',
    url: 'https://egsa-space-technology-portal.com/courses/satellite-attitude-determination-and-control-subsystem',
    featured: true,
  },
  {
    slug: 'satellite-communication-telemetry-tracking-and-command-subsystems',
    title: 'Satellite Communication, Telemetry Tracking & Command (TT&C)',
    category: 'Ground Station & Telemetry',
    level: 'Intermediate / Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'RF Link Budget & Modulation Tools',
    description:
      'Formulation of RF link budgets, antenna radiation patterns, Doppler shift calculation, and telemetry demodulation for ground stations.',
    url: 'https://egsa-space-technology-portal.com/courses/satellite-communication-telemetry-tracking-and-command-subsystems',
    featured: true,
  },
  {
    slug: 'thermal-control-subsystem-in-satellites',
    title: 'Thermal Control Subsystem in Satellites',
    category: 'Satellite Subsystems',
    level: 'Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'Thermal Desktop (Licensed to EGSA)',
    description:
      'Thermal balance analysis, multilayer insulation (MLI), nodal network modeling, and thermal vacuum chamber test correlation.',
    url: 'https://egsa-space-technology-portal.com/courses/thermal-control-subsystem-in-satellites',
    featured: true,
  },
  {
    slug: 'satellite-structure-design-and-mechanical-components',
    title: 'Satellite Structure Design & Mechanical Components',
    category: 'Satellite Subsystems',
    level: 'Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'ANSYS, NASTRAN, Siemens NX',
    description:
      'Finite Element Analysis (FEA), vibration modes, acoustic launch loads, and structural qualification using ANSYS & NASTRAN.',
    url: 'https://egsa-space-technology-portal.com/courses/satellite-structure-design-and-mechanical-components',
    featured: true,
  },
  {
    slug: 'introduction-to-satellite-ground-control-station-gcs-design',
    title: 'Introduction to Satellite Ground Control Station (GCS) Design',
    category: 'Ground Station & Telemetry',
    level: 'Intermediate',
    duration: 'Self-Paced Video Modules',
    software: 'Ground Control Station Software',
    description:
      'Design of tracking antenna rotors, low-noise amplifiers (LNA), automated orbital pass tracking, and telecommand transmission.',
    url: 'https://egsa-space-technology-portal.com/courses/introduction-to-satellite-ground-control-station-gcs-design',
    featured: true,
  },
  {
    slug: 'satellite-electrical-power-subsystem',
    title: 'Satellite Electrical Power Subsystem (EPS)',
    category: 'Satellite Subsystems',
    level: 'Intermediate / Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'Power Budget & Solar Modeling',
    description:
      'Photovoltaic solar cell modeling, Li-ion battery charge-discharge regimes, MPPT controllers, and orbital power budgets.',
    url: 'https://egsa-space-technology-portal.com/courses/satellite-electrical-power-subsystem',
    featured: false,
  },
  {
    slug: 'introduction-to-orbital-mechanics',
    title: 'Introduction to Orbital Mechanics',
    category: 'Foundations & Systems',
    level: 'Foundational',
    duration: 'Self-Paced Video Modules',
    software: 'Keplerian Trajectory Tools',
    description:
      'Two-body problem, Keplerian orbital elements, orbital perturbations, ground tracks, and Hohmann transfer maneuvers.',
    url: 'https://egsa-space-technology-portal.com/courses/introduction-to-orbital-mechanics',
    featured: false,
  },
  {
    slug: 'satellite-payload-subsystem',
    title: 'Satellite Payload Subsystem & Optical Sensors',
    category: 'Foundations & Systems',
    level: 'Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'OpticStudio Zemax (Licensed to EGSA)',
    description:
      'Optical payload design, Ground Sampling Distance (GSD), Modulation Transfer Function (MTF), and multispectral imagery design.',
    url: 'https://egsa-space-technology-portal.com/courses/satellite-payload-subsystem',
    featured: false,
  },
  {
    slug: 'satellite-on-board-computer-subsystem',
    title: 'Satellite On-Board Computer (OBC) & Flight Software',
    category: 'Satellite Subsystems',
    level: 'Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'Eclipse IDE for C/C++ Space Software',
    description:
      'Spacecraft microcontrollers, RTOS flight software, watchdog timers, telemetry handling, and fault-detection-isolation-recovery (FDIR).',
    url: 'https://egsa-space-technology-portal.com/courses/satellite-on-board-computer-subsystem',
    featured: false,
  },
  {
    slug: 'satellite-flight-control-center',
    title: 'Satellite Flight Control Center & In-Flight Operations',
    category: 'Ground Station & Telemetry',
    level: 'Advanced / Professional',
    duration: 'Self-Paced Video Modules',
    software: 'In-Flight Operations Software',
    description:
      'Real-time orbital telemetry monitoring, telecommand validation, anomaly response, and satellite constellation management.',
    url: 'https://egsa-space-technology-portal.com/courses/satellite-flight-control-center',
    featured: false,
  },
  {
    slug: 'introduction-to-satellite-assembly-integration-and-testing',
    title: 'Introduction to Satellite Assembly, Integration & Testing (AIT)',
    category: 'Foundations & Systems',
    level: 'Intermediate / Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'Cleanroom & AIT Protocols',
    description:
      'Cleanroom ISO classifications, harness integration, mass properties measurement, vibration qualification, and thermal vacuum testing.',
    url: 'https://egsa-space-technology-portal.com/courses/introduction-to-satellite-assembly-integration-and-testing',
    featured: false,
  },
  {
    slug: 'new-course-31',
    title: 'Using Artificial Intelligence in Space Imaging Systems',
    category: 'Foundations & Systems',
    level: 'Advanced',
    duration: 'Self-Paced Video Modules',
    software: 'AI / Machine Learning for Space Data',
    description:
      'Application of computer vision and deep learning to satellite imagery, edge AI inference aboard spacecraft, and Earth observation analytics.',
    url: 'https://egsa-space-technology-portal.com/courses/new-course-31',
    featured: false,
  },
  {
    slug: 'ground-reception-management',
    title: 'Ground Reception Management & Satellite Data Processing',
    category: 'Ground Station & Telemetry',
    level: 'Intermediate',
    duration: 'Self-Paced Video Modules',
    software: 'Ground Reception & Decoding Suites',
    description:
      'Downlink reception, signal demodulation, raw data parsing, radiometric calibration, and satellite data distribution pipelines.',
    url: 'https://egsa-space-technology-portal.com/courses/ground-reception-management',
    featured: false,
  },
  {
    slug: 'space-project-management-and-planning',
    title: 'Space Project Management & Mission Planning',
    category: 'Foundations & Systems',
    level: 'Professional',
    duration: 'Self-Paced Video Modules',
    software: 'Space Project Governance Tools',
    description:
      'ECSS standards, milestone reviews (PDR, CDR, FRR), risk management, schedule coordination, and space project lifecycle execution.',
    url: 'https://egsa-space-technology-portal.com/courses/space-project-management-and-planning',
    featured: false,
  },
  {
    slug: 'introduction-to-space-environment--its-effect-on-satellite-systems',
    title: 'Introduction to Space Environment & Its Effect on Satellites',
    category: 'Foundations & Systems',
    level: 'Foundational',
    duration: 'Self-Paced Video Modules',
    software: 'Space Environment Models',
    description:
      'Vacuum effects, atomic oxygen erosion, ionizing radiation, Van Allen belts, micrometeoroids, and spacecraft charging mitigation.',
    url: 'https://egsa-space-technology-portal.com/courses/introduction-to-space-environment--its-effect-on-satellite-systems',
    featured: false,
  },
  {
    slug: 'introduction-to-satellite-systems-engineering',
    title: 'Introduction to Satellite Systems Engineering',
    category: 'Foundations & Systems',
    level: 'Intermediate',
    duration: 'Self-Paced Video Modules',
    software: 'Systems Engineering V-Model',
    description:
      'Translating stakeholder requirements into spacecraft functional architecture, budget allocations (mass, power, link), and verification plans.',
    url: 'https://egsa-space-technology-portal.com/courses/introduction-to-satellite-systems-engineering',
    featured: false,
  },
  {
    slug: 'introduction-to-satellite-subsystems',
    title: 'Introduction to Satellite Subsystems',
    category: 'Satellite Subsystems',
    level: 'Foundational',
    duration: 'Self-Paced Video Modules',
    software: 'Subsystems Architecture',
    description:
      'Comprehensive functional survey of power, communications, propulsion, attitude control, structure, and onboard computer subsystems.',
    url: 'https://egsa-space-technology-portal.com/courses/introduction-to-satellite-subsystems',
    featured: false,
  },
];

export const HYBRID_LEARNING_PATHS = [
  {
    id: 'path-cubesat',
    title: 'SmallSat & CubeSat Mission Systems Engineer',
    badge: 'Hardware & RF Engineering',
    color: '#00E5FF',
    targetAudience: 'Engineering undergraduates, graduate researchers, and avionics developers',
    onlinePhase: {
      portal: 'Online Recorded Portal',
      modules: [
        'Introduction to Space Engineering and Satellite Mission',
        'Satellite Communication, Telemetry Tracking and Command (TT&C)',
        'Satellite On-Board Computer Subsystem (OBC)',
      ],
      description: 'Master orbital mechanics, RF link margins, and real-time flight software architecture online at your own pace.',
    },
    offlinePhase: {
      portal: 'EGSA Space Academy (On-Site Cleanrooms)',
      course: 'CubeSat Telemetry & Ground Stations',
      courseId: '6ad68d5c553bc1845e03866b',
      duration: '8-Week Cohort Program',
      location: 'EGSA Cleanrooms & TT&C Ground Station, Space City',
      description: 'Hands-on RF lab sessions, antenna tuning, CubeSat hardware integration, and decoding live orbital passes with Dr. Hazem Farouk.',
    },
    outcome: 'Qualified SmallSat System Engineer capable of hardware integration, link budget analysis, and live ground tracking.',
  },
  {
    id: 'path-operations',
    title: 'Satellite Mission Operations & Flight Controller',
    badge: 'Operations & Mission Command',
    color: '#38BDF8',
    targetAudience: 'Aerospace cadets, telecommunications specialists, and mission planners',
    onlinePhase: {
      portal: 'Online Recorded Portal',
      modules: [
        'Introduction to Satellite Ground Control Station (GCS) Design',
        'Satellite Flight Control Center & In-Flight Operations',
        'Ground Reception Management & Satellite Data Processing',
      ],
      description: 'Study tracking antenna mechanics, mission control room console roles, and telecommand verification protocols online.',
    },
    offlinePhase: {
      portal: 'EGSA Space Academy (On-Site Labs)',
      course: 'Satellite Operations & Ground Control',
      slug: 'satellite-operations-ground-control',
      duration: 'Intensive Practical Program',
      location: 'EGSA Mission Control Center (MCC), Space City',
      description: 'Real-time telemetry tracking on active EGSA ground station dishes, anomaly simulation drills, and flight telemetry analysis.',
    },
    outcome: 'Certified Space Operation Control & Management Specialist (SOCMS) ready for flight control console operations.',
  },
  {
    id: 'path-mechanical-thermal',
    title: 'Spacecraft Structural & Thermal Qualification Architect',
    badge: 'Structures & Environment Testing',
    color: '#D4B87C',
    targetAudience: 'Mechanical engineers, materials scientists, and space payload designers',
    onlinePhase: {
      portal: 'Online Recorded Portal',
      modules: [
        'Satellite Structure Design and Mechanical Components (ANSYS/NASTRAN)',
        'Thermal Control Subsystem in Satellites (Thermal Desktop)',
        'Introduction to Space Environment & Its Effect on Satellites',
      ],
      description: 'Build high-fidelity finite element models in ANSYS and thermal nodal balance models in Thermal Desktop.',
    },
    offlinePhase: {
      portal: 'EGSA Space Academy (On-Site Labs)',
      course: 'Space Systems Engineering & AITC Environmental Testing',
      slug: 'space-systems-engineering',
      duration: 'Practical Cleanroom Immersion',
      location: 'EGSA Satellite Assembly, Integration & Testing Center (AITC)',
      description: 'Vibration table testing, thermal-vacuum chamber (TVAC) operation, cleanroom ISO protocols, and mass properties validation.',
    },
    outcome: 'Spacecraft qualification engineer proficient in both FEA/thermal simulation and cleanroom environmental test execution.',
  },
];
