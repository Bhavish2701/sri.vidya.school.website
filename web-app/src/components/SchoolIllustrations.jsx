import React from 'react';

/**
 * Custom editorial flat-vector illustrations tailored to Sri Vidya E.M High School
 * Palette: Oxford Navy (#13294B), Deep Midnight (#0C1B33), Warm Cream (#F4EFE6),
 * Soft Sand (#EAE2D3), Antique Gold (#B48327), Warm Champagne (#FBF3DB)
 */

export function UnifiedCampusVector({ className = 'w-full max-w-md h-auto' }) {
  return (
    <svg viewBox="0 0 460 320" fill="none" className={className} role="img" aria-label="Unified School ERP Connected Modules">
      {/* Subtle ground line */}
      <line x1="36" y1="276" x2="424" y2="276" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />

      {/* Curved connector paths */}
      <path d="M236 144 C210 112, 146 106, 146 86" stroke="#13294B" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M244 144 L244 86" stroke="#13294B" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M252 144 C280 112, 338 106, 338 86" stroke="#13294B" strokeWidth="1.75" strokeLinecap="round" />

      {/* Terminal dots */}
      <circle cx="146" cy="86" r="3.5" fill="#B48327" />
      <circle cx="244" cy="86" r="3.5" fill="#B48327" />
      <circle cx="338" cy="86" r="3.5" fill="#B48327" />

      {/* Floating Tile 1: Circulars / Mail */}
      <rect x="114" y="22" width="64" height="56" rx="14" fill="#FFFFFF" stroke="#C5BBAE" strokeWidth="1.5" />
      <rect x="128" y="37" width="36" height="26" rx="5" fill="#13294B" />
      <path d="M130 39 L146 51 L162 39" stroke="#F4EFE6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Floating Tile 2: Attendance Checklist */}
      <rect x="212" y="22" width="64" height="56" rx="14" fill="#FFFFFF" stroke="#C5BBAE" strokeWidth="1.5" />
      <rect x="228" y="34" width="32" height="34" rx="5" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.75" />
      <rect x="237" y="30" width="14" height="6" rx="3" fill="#B48327" />
      <path d="M234 45 L237 48 L242 43" stroke="#13294B" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="246" y1="46" x2="255" y2="46" stroke="#13294B" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M234 55 L237 58 L242 53" stroke="#13294B" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="246" y1="56" x2="255" y2="56" stroke="#B48327" strokeWidth="1.75" strokeLinecap="round" />

      {/* Floating Tile 3: Student / Faculty Directory */}
      <rect x="306" y="22" width="64" height="56" rx="14" fill="#FFFFFF" stroke="#C5BBAE" strokeWidth="1.5" />
      <rect x="323" y="33" width="30" height="34" rx="5" fill="#13294B" />
      <circle cx="339" cy="45" r="5" fill="#FBF3DB" />
      <path d="M330 59 C330 54, 348 54, 348 59" stroke="#FBF3DB" strokeWidth="2" strokeLinecap="round" />
      <circle cx="323" cy="41" r="2" fill="#B48327" />
      <circle cx="323" cy="49" r="2" fill="#B48327" />
      <circle cx="323" cy="57" r="2" fill="#B48327" />

      {/* Floating Tile 4: Dashed Add / More */}
      <rect x="386" y="22" width="54" height="56" rx="14" fill="#F4EFE6" stroke="#C5BBAE" strokeWidth="1.5" strokeDasharray="4 4" />
      <line x1="413" y1="42" x2="413" y2="58" stroke="#8A6116" strokeWidth="2" strokeLinecap="round" />
      <line x1="405" y1="50" x2="421" y2="50" stroke="#8A6116" strokeWidth="2" strokeLinecap="round" />

      {/* Auth Key Tag */}
      <rect x="232" y="132" width="24" height="36" rx="7" fill="#B48327" />
      <circle cx="244" cy="145" r="4.5" fill="#FFFFFF" />
      <rect x="242.5" y="148" width="3" height="10" rx="1.5" fill="#FFFFFF" />
      <line x1="244" y1="168" x2="244" y2="188" stroke="#13294B" strokeWidth="1.75" strokeDasharray="3 3" />

      {/* Desk */}
      <rect x="148" y="256" width="212" height="10" rx="5" fill="#EAE2D3" stroke="#C5BBAE" strokeWidth="1.25" />
      <rect x="292" y="266" width="12" height="10" fill="#C5BBAE" />

      {/* Laptop */}
      <path d="M188 184 H300 L292 250 H196 Z" fill="#0C1B33" rx="6" />
      <rect x="196" y="190" width="96" height="54" rx="5" fill="#FFFFFF" />
      <circle cx="244" cy="209" r="11" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />
      <circle cx="244" cy="206" r="4" fill="#13294B" />
      <path d="M237 216 C237 212, 251 212, 251 216" stroke="#13294B" strokeWidth="1.75" strokeLinecap="round" />
      <rect x="212" y="226" width="64" height="12" rx="6" fill="#F4EFE6" stroke="#13294B" strokeWidth="1.25" />
      <circle cx="222" cy="232" r="2" fill="#13294B" />
      <circle cx="230" cy="232" r="2" fill="#13294B" />
      <circle cx="238" cy="232" r="2" fill="#13294B" />
      <circle cx="246" cy="232" r="2" fill="#13294B" />
      <path d="M262 232 L265 235 L270 229" stroke="#B48327" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="176" y="250" width="124" height="6" rx="3" fill="#13294B" />

      {/* Chair Back */}
      <path d="M64 196 C64 188, 72 184, 80 186 L108 194 L94 276 L58 276 Z" fill="#EAE2D3" stroke="#C5BBAE" strokeWidth="1.25" />

      {/* Person (Oxford Navy Sweater) */}
      <path d="M96 174 C96 158, 128 158, 144 176 L176 226 L196 244 L168 250 L138 220 L140 276 L92 276 Z" fill="#13294B" />
      {/* Arm */}
      <path d="M128 190 L166 238 L192 246" stroke="#13294B" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="194" cy="247" r="6" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="1.5" />
      {/* Head */}
      <circle cx="122" cy="142" r="20" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
      {/* Hair */}
      <path d="M102 142 C98 122, 122 114, 140 124 C146 128, 142 136, 134 134 C122 130, 114 138, 112 148 Z" fill="#0C1B33" />
      {/* Friendly smile & eye */}
      <circle cx="131" cy="141" r="1.8" fill="#0C1B33" />
      <path d="M128 150 C131 153, 135 152, 137 149" stroke="#0C1B33" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AdmissionsJourneyVector({ className = 'w-full max-w-sm h-auto' }) {
  return (
    <svg viewBox="0 0 420 260" fill="none" className={className} role="img" aria-label="Admissions Verification and Onboarding">
      <line x1="28" y1="232" x2="392" y2="232" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />

      {/* Connecting nodes */}
      <path d="M135 128 C165 92, 210 74, 240 62" stroke="#B48327" strokeWidth="1.75" strokeDasharray="4 4" />
      <path d="M270 118 L320 92" stroke="#13294B" strokeWidth="1.75" />
      <circle cx="240" cy="62" r="4" fill="#B48327" />
      <circle cx="320" cy="92" r="4" fill="#13294B" />

      {/* Main Application Sheet Card */}
      <rect x="132" y="88" width="146" height="132" rx="16" fill="#FFFFFF" stroke="#13294B" strokeWidth="2" />
      <rect x="148" y="106" width="54" height="12" rx="6" fill="#FBF3DB" />
      <rect x="154" y="110" width="42" height="4" rx="2" fill="#8A6116" />
      <line x1="148" y1="134" x2="260" y2="134" stroke="#EAE2D3" strokeWidth="6" strokeLinecap="round" />
      <line x1="148" y1="152" x2="244" y2="152" stroke="#EAE2D3" strokeWidth="6" strokeLinecap="round" />
      <line x1="148" y1="170" x2="226" y2="170" stroke="#EAE2D3" strokeWidth="6" strokeLinecap="round" />
      <rect x="148" y="186" width="90" height="20" rx="10" fill="#13294B" />
      <line x1="168" y1="196" x2="218" y2="196" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

      {/* Floating Verification Check */}
      <rect x="218" y="22" width="52" height="52" rx="14" fill="#FBF3DB" stroke="#B48327" strokeWidth="1.75" />
      <path d="M233 48 L241 56 L256 39" stroke="#13294B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      {/* Floating Student ID Card */}
      <rect x="308" y="54" width="84" height="62" rx="14" fill="#0C1B33" />
      <circle cx="332" cy="80" r="9" fill="#FBF3DB" />
      <line x1="348" y1="75" x2="376" y2="75" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <line x1="348" y1="86" x2="368" y2="86" stroke="#B48327" strokeWidth="3" strokeLinecap="round" />
      <line x1="322" y1="100" x2="376" y2="100" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" />

      {/* Student Character Left */}
      <circle cx="76" cy="112" r="18" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
      <path d="M58 110 C58 92, 92 90, 94 108 C84 104, 68 104, 58 110 Z" fill="#0C1B33" />
      <path d="M50 164 C50 142, 102 142, 102 164 L106 232 L46 232 Z" fill="#13294B" />
      <rect x="52" y="156" width="16" height="44" rx="8" fill="#B48327" />
      <path d="M98 164 L132 142" stroke="#13294B" strokeWidth="12" strokeLinecap="round" />
      <circle cx="134" cy="141" r="5" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="1.5" />
    </svg>
  );
}

export function SmartAcademicsVector({ className = 'w-full max-w-sm h-auto' }) {
  return (
    <svg viewBox="0 0 420 260" fill="none" className={className} role="img" aria-label="Academic Programs and STEM">
      <line x1="28" y1="234" x2="392" y2="234" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />

      {/* Floating Smartboard */}
      <rect x="92" y="34" width="236" height="146" rx="18" fill="#0C1B33" />
      <rect x="104" y="46" width="212" height="122" rx="10" fill="#FFFFFF" />

      {/* Graph & Equation Lines on Board */}
      <path d="M126 138 L158 108 L186 122 L222 78" stroke="#B48327" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="222" cy="78" r="5" fill="#13294B" />
      <rect x="242" y="72" width="54" height="24" rx="8" fill="#FBF3DB" />
      <line x1="252" y1="84" x2="286" y2="84" stroke="#8A6116" strokeWidth="3" strokeLinecap="round" />
      <line x1="242" y1="112" x2="294" y2="112" stroke="#EAE2D3" strokeWidth="5" strokeLinecap="round" />
      <line x1="242" y1="128" x2="278" y2="128" stroke="#EAE2D3" strokeWidth="5" strokeLinecap="round" />

      {/* Graduation Cap Badge Top Left */}
      <rect x="34" y="48" width="66" height="58" rx="14" fill="#FBF3DB" stroke="#B48327" strokeWidth="1.75" />
      <path d="M67 66 L48 75 L67 84 L86 75 Z" fill="#13294B" />
      <path d="M56 80 V88 C56 91, 78 91, 78 88 V80" stroke="#13294B" strokeWidth="2" />

      {/* Books Stack Bottom Right */}
      <rect x="288" y="196" width="90" height="16" rx="5" fill="#13294B" />
      <rect x="296" y="214" width="82" height="18" rx="5" fill="#B48327" />

      {/* Scholar Foreground Left */}
      <circle cx="110" cy="170" r="16" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
      <path d="M94 168 C94 152, 126 152, 126 168 Z" fill="#0C1B33" />
      <path d="M84 206 C84 190, 136 190, 136 206 L140 234 L80 234 Z" fill="#13294B" />
    </svg>
  );
}

export function SmartClassroomVector({ className = 'w-full h-40' }) {
  return (
    <svg viewBox="0 0 320 180" fill="none" className={className} role="img" aria-label="Interactive Smart Classrooms">
      <rect width="320" height="180" fill="#F4EFE6" />
      <rect x="48" y="26" width="224" height="110" rx="14" fill="#0C1B33" />
      <rect x="58" y="36" width="204" height="90" rx="8" fill="#FFFFFF" />
      <path d="M82 104 Q120 62 158 92 T232 64" stroke="#B48327" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <circle cx="232" cy="64" r="5" fill="#13294B" />
      <rect x="78" y="50" width="60" height="16" rx="8" fill="#FBF3DB" />
      <rect x="116" y="136" width="88" height="10" rx="5" fill="#EAE2D3" />
      <circle cx="96" cy="156" r="12" fill="#13294B" />
      <circle cx="160" cy="156" r="12" fill="#B48327" />
      <circle cx="224" cy="156" r="12" fill="#13294B" />
    </svg>
  );
}

export function ScienceLabVector({ className = 'w-full h-40' }) {
  return (
    <svg viewBox="0 0 320 180" fill="none" className={className} role="img" aria-label="Modern Science and STEM Lab">
      <rect width="320" height="180" fill="#F4EFE6" />
      {/* Bench */}
      <line x1="40" y1="148" x2="280" y2="148" stroke="#13294B" strokeWidth="3" strokeLinecap="round" />
      {/* Conical Flask */}
      <path d="M108 56 H128 L148 134 C150 142, 144 146, 136 146 H100 C92 146, 86 142, 88 134 Z" fill="#FFFFFF" stroke="#13294B" strokeWidth="2.5" />
      <path d="M96 114 H140 L145 134 C146 139, 142 142, 136 142 H100 C94 142, 90 139, 91 134 Z" fill="#B48327" />
      <circle cx="116" cy="40" r="4" fill="#B48327" />
      <circle cx="126" cy="30" r="3" fill="#13294B" />
      {/* Microscope & Atom Card */}
      <rect x="178" y="42" width="84" height="84" rx="18" fill="#0C1B33" />
      <ellipse cx="220" cy="84" rx="24" ry="10" transform="rotate(35 220 84)" stroke="#FBF3DB" strokeWidth="2" />
      <ellipse cx="220" cy="84" rx="24" ry="10" transform="rotate(-35 220 84)" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="220" cy="84" r="5" fill="#B48327" />
    </svg>
  );
}

export function SportsCampusVector({ className = 'w-full h-40' }) {
  return (
    <svg viewBox="0 0 320 180" fill="none" className={className} role="img" aria-label="Dedicated Sports Arena">
      <rect width="320" height="180" fill="#F4EFE6" />
      {/* Oval Track */}
      <rect x="46" y="46" width="228" height="96" rx="48" fill="#EAE2D3" stroke="#13294B" strokeWidth="2.5" />
      <rect x="74" y="68" width="172" height="52" rx="26" fill="#FFFFFF" stroke="#B48327" strokeWidth="2" strokeDasharray="5 5" />
      {/* Trophy Icon Center */}
      <path d="M142 54 H178 V74 C178 86, 168 94, 160 94 C152 94, 142 86, 142 74 Z" fill="#B48327" />
      <rect x="156" y="94" width="8" height="16" fill="#13294B" />
      <rect x="146" y="108" width="28" height="7" rx="3.5" fill="#13294B" />
      <circle cx="160" cy="70" r="6" fill="#FBF3DB" />
    </svg>
  );
}

export function SafeCampusVector({ className = 'w-full h-40' }) {
  return (
    <svg viewBox="0 0 320 180" fill="none" className={className} role="img" aria-label="Safe and Clean Campus">
      <rect width="320" height="180" fill="#F4EFE6" />
      <line x1="40" y1="150" x2="280" y2="150" stroke="#C5BBAE" strokeWidth="2" />
      {/* School Building */}
      <rect x="74" y="66" width="172" height="84" rx="12" fill="#FFFFFF" stroke="#13294B" strokeWidth="2" />
      <rect x="136" y="44" width="48" height="106" rx="8" fill="#13294B" />
      <rect x="148" y="114" width="24" height="36" rx="4" fill="#B48327" />
      {/* Shield Check Badge */}
      <path d="M224 28 L254 38 V62 C254 80, 239 92, 224 98 C209 92, 194 80, 194 62 V38 Z" fill="#FBF3DB" stroke="#B48327" strokeWidth="2" />
      <path d="M214 64 L221 71 L236 55" stroke="#13294B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CampusAppointmentVector({ className = 'w-full max-w-sm h-auto' }) {
  return (
    <svg viewBox="0 0 420 240" fill="none" className={className} role="img" aria-label="Schedule Principal Appointment">
      <line x1="28" y1="214" x2="392" y2="214" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />
      {/* Calendar Badge Center */}
      <rect x="146" y="36" width="128" height="114" rx="18" fill="#FFFFFF" stroke="#13294B" strokeWidth="2" />
      <rect x="146" y="36" width="128" height="32" rx="18" fill="#13294B" />
      <circle cx="176" cy="52" r="4" fill="#FBF3DB" />
      <circle cx="244" cy="52" r="4" fill="#FBF3DB" />
      <rect x="166" y="84" width="38" height="24" rx="6" fill="#FBF3DB" />
      <path d="M178 96 L183 101 L194 90" stroke="#8A6116" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="214" y1="90" x2="254" y2="90" stroke="#EAE2D3" strokeWidth="6" strokeLinecap="round" />
      <line x1="214" y1="104" x2="246" y2="104" stroke="#EAE2D3" strokeWidth="6" strokeLinecap="round" />
      <rect x="166" y="122" width="88" height="14" rx="7" fill="#B48327" />

      {/* Parent & Educator Dots */}
      <circle cx="88" cy="144" r="16" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
      <path d="M64 214 C64 176, 112 176, 112 214 Z" fill="#13294B" />
      <circle cx="332" cy="144" r="16" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
      <path d="M308 214 C308 176, 356 176, 356 214 Z" fill="#0C1B33" />
    </svg>
  );
}

export function PendurthiCampusRouteVector({ className = 'w-full max-w-sm h-auto' }) {
  return (
    <svg viewBox="0 0 420 200" fill="none" className={className} role="img" aria-label="Campus Bus Fleet and Location Route">
      <path d="M40 160 C130 160, 160 110, 240 110 C300 110, 330 68, 376 68" stroke="#13294B" strokeWidth="2.5" strokeDasharray="6 6" fill="none" />
      <circle cx="48" cy="160" r="6" fill="#B48327" />
      <circle cx="236" cy="110" r="6" fill="#B48327" />

      {/* Campus Location Pin Right */}
      <path d="M376 26 C392 26, 404 38, 404 54 C404 72, 376 96, 376 96 C376 96, 348 72, 348 54 C348 38, 360 26, 376 26 Z" fill="#13294B" />
      <circle cx="376" cy="54" r="10" fill="#FBF3DB" />

      {/* Minimalist School Bus */}
      <rect x="76" y="76" width="124" height="62" rx="14" fill="#B48327" />
      <rect x="86" y="88" width="28" height="20" rx="4" fill="#FFFFFF" />
      <rect x="120" y="88" width="28" height="20" rx="4" fill="#FFFFFF" />
      <rect x="154" y="88" width="34" height="20" rx="4" fill="#0C1B33" />
      <circle cx="104" cy="140" r="12" fill="#0C1B33" stroke="#F4EFE6" strokeWidth="3" />
      <circle cx="172" cy="140" r="12" fill="#0C1B33" stroke="#F4EFE6" strokeWidth="3" />
    </svg>
  );
}

export function HeroSchoolCampusVector({ className = 'w-full h-auto' }) {
  return (
    <svg viewBox="0 0 520 360" fill="none" className={className} role="img" aria-label="Sri Vidya School Campus Building and Students Learning">
      {/* Soft backdrop shapes in Warm Champagne & Antique Gold */}
      <circle cx="260" cy="168" r="134" fill="#FBF3DB" />
      <circle cx="260" cy="168" r="102" fill="#F4EFE6" stroke="#B48327" strokeWidth="1.5" strokeDasharray="6 6" />

      {/* Rising Sun Rays behind pediment */}
      <path d="M260 44 L252 68 L268 68 Z" fill="#B48327" />
      <path d="M212 56 L220 79 L234 71 Z" fill="#8A6116" opacity="0.85" />
      <path d="M308 56 L286 71 L300 79 Z" fill="#8A6116" opacity="0.85" />
      <path d="M174 84 L196 99 L204 86 Z" fill="#B48327" opacity="0.8" />
      <path d="M346 84 L316 86 L324 99 Z" fill="#B48327" opacity="0.8" />
      <path d="M212 104 C212 76, 308 76, 308 104 Z" fill="#B48327" opacity="0.9" />

      {/* Campus Landscaping Trees */}
      <circle cx="62" cy="244" r="24" fill="#EAE2D3" stroke="#13294B" strokeWidth="1.5" />
      <circle cx="48" cy="256" r="18" fill="#13294B" />
      <rect x="59" y="258" width="6" height="32" rx="3" fill="#8A6116" />

      <circle cx="458" cy="242" r="26" fill="#EAE2D3" stroke="#13294B" strokeWidth="1.5" />
      <circle cx="474" cy="256" r="18" fill="#13294B" />
      <rect x="456" y="258" width="6" height="32" rx="3" fill="#8A6116" />

      {/* Left & Right Classroom Wings */}
      <rect x="86" y="176" width="102" height="114" rx="10" fill="#FFFFFF" stroke="#13294B" strokeWidth="2" />
      <rect x="82" y="166" width="110" height="14" rx="5" fill="#B48327" />
      {/* Left wing classroom windows */}
      <rect x="104" y="196" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />
      <rect x="142" y="196" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />
      <rect x="104" y="232" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />
      <rect x="142" y="232" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />

      <rect x="332" y="176" width="102" height="114" rx="10" fill="#FFFFFF" stroke="#13294B" strokeWidth="2" />
      <rect x="328" y="166" width="110" height="14" rx="5" fill="#B48327" />
      {/* Right wing classroom windows */}
      <rect x="352" y="196" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />
      <rect x="390" y="196" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />
      <rect x="352" y="232" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />
      <rect x="390" y="232" width="24" height="22" rx="4" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.5" />

      {/* Central Main Academic Block */}
      <rect x="176" y="132" width="168" height="158" rx="12" fill="#FFFFFF" stroke="#13294B" strokeWidth="2.2" />
      {/* Roof Pediment */}
      <path d="M164 134 L260 94 L356 134 Z" fill="#13294B" />
      {/* Emblem Clock Circle with Gold Crest Motif */}
      <circle cx="260" cy="119" r="10" fill="#FFFFFF" />
      <circle cx="260" cy="119" r="5" fill="#B48327" />

      {/* Central Windows & Entrance Arch */}
      <rect x="200" y="152" width="30" height="28" rx="5" fill="#FBF3DB" stroke="#B48327" strokeWidth="1.5" />
      <rect x="245" y="152" width="30" height="28" rx="5" fill="#FBF3DB" stroke="#B48327" strokeWidth="1.5" />
      <rect x="290" y="152" width="30" height="28" rx="5" fill="#FBF3DB" stroke="#B48327" strokeWidth="1.5" />

      {/* Grand Arched School Entrance */}
      <path d="M234 290 V222 C234 206, 286 206, 286 222 V290 Z" fill="#0C1B33" />
      <path d="M242 290 V226 C242 214, 278 214, 278 226 V290 Z" fill="#B48327" opacity="0.25" />
      <rect x="224" y="284" width="72" height="8" rx="4" fill="#EAE2D3" stroke="#C5BBAE" strokeWidth="1.2" />

      {/* Ground Platform */}
      <line x1="28" y1="292" x2="492" y2="292" stroke="#13294B" strokeWidth="2.5" strokeLinecap="round" />

      {/* Floating Educational Tile Left: STEM Atom */}
      <g transform="translate(40, 80)">
        <rect width="62" height="54" rx="14" fill="#FFFFFF" stroke="#C5BBAE" strokeWidth="1.5" />
        <ellipse cx="31" cy="27" rx="16" ry="7" transform="rotate(-25 31 27)" stroke="#13294B" strokeWidth="1.75" />
        <ellipse cx="31" cy="27" rx="16" ry="7" transform="rotate(25 31 27)" stroke="#8A6116" strokeWidth="1.75" />
        <circle cx="31" cy="27" r="4" fill="#B48327" />
      </g>

      {/* Floating Educational Tile Right: Open Book & Flame */}
      <g transform="translate(418, 86)">
        <rect width="64" height="54" rx="14" fill="#FFFFFF" stroke="#C5BBAE" strokeWidth="1.5" />
        <path d="M14 22 C22 18, 30 22, 32 26 C34 22, 42 18, 50 22 V39 C42 35, 34 39, 32 42 C30 39, 22 35, 14 39 Z" fill="#FBF3DB" stroke="#13294B" strokeWidth="1.75" strokeLinejoin="round" />
        <path d="M32 10 C35 14, 34 18, 32 20 C30 18, 29 14, 32 10 Z" fill="#B48327" />
      </g>

      {/* Foreground Students Learning Together */}
      {/* Student 1 */}
      <g transform="translate(106, 228)">
        <circle cx="28" cy="22" r="14" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
        <path d="M14 21 C14 8, 42 8, 42 21 C36 17, 20 17, 14 21 Z" fill="#0C1B33" />
        <circle cx="24" cy="22" r="1.5" fill="#0C1B33" />
        <circle cx="32" cy="22" r="1.5" fill="#0C1B33" />
        <path d="M25 27 C27 29, 30 29, 32 27" stroke="#0C1B33" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M10 64 C10 42, 46 42, 46 64 L48 92 L8 92 Z" fill="#13294B" />
        {/* Held Open Book */}
        <rect x="30" y="52" width="22" height="16" rx="3" fill="#FFFFFF" stroke="#13294B" strokeWidth="1.75" />
        <line x1="41" y1="53" x2="41" y2="67" stroke="#B48327" strokeWidth="1.5" />
      </g>

      {/* Student 2 */}
      <g transform="translate(342, 228)">
        <circle cx="28" cy="22" r="14" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
        <path d="M15 18 C16 6, 40 6, 41 18 C34 14, 22 14, 15 18 Z" fill="#0C1B33" />
        <circle cx="24" cy="22" r="1.5" fill="#0C1B33" />
        <circle cx="32" cy="22" r="1.5" fill="#0C1B33" />
        <path d="M25 27 C27 29, 30 29, 32 27" stroke="#0C1B33" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="36" y="44" width="12" height="28" rx="6" fill="#B48327" />
        <path d="M10 64 C10 42, 46 42, 46 64 L48 92 L8 92 Z" fill="#13294B" />
        {/* Held Book */}
        <rect x="2" y="52" width="20" height="15" rx="3" fill="#FBF3DB" stroke="#8A6116" strokeWidth="1.75" />
      </g>

      {/* Subtle ground accent lines */}
      <line x1="170" y1="304" x2="350" y2="304" stroke="#EAE2D3" strokeWidth="3" strokeLinecap="round" />
      <line x1="215" y1="316" x2="305" y2="316" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function AboutHeritageVector({ className = 'w-full max-w-sm h-auto' }) {
  return (
    <svg viewBox="0 0 400 280" fill="none" className={className} role="img" aria-label="Sri Vidya School Heritage, Values and Student Growth Illustration">
      {/* Ground hairline */}
      <line x1="40" y1="242" x2="360" y2="242" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />

      {/* Warm cream sun halo */}
      <circle cx="200" cy="126" r="88" fill="#FBF3DB" />
      <circle cx="200" cy="126" r="66" fill="#F4EFE6" stroke="#B48327" strokeWidth="1.5" strokeDasharray="5 5" />

      {/* Open Knowledge Book Pedestal */}
      <path d="M126 176 C158 164, 188 170, 200 182 C212 170, 242 164, 274 176 V228 C242 216, 212 222, 200 232 C188 222, 158 216, 126 228 Z" fill="#FFFFFF" stroke="#13294B" strokeWidth="2.2" strokeLinejoin="round" />
      <line x1="200" y1="182" x2="200" y2="232" stroke="#B48327" strokeWidth="2" />
      <line x1="144" y1="194" x2="184" y2="194" stroke="#EAE2D3" strokeWidth="3" strokeLinecap="round" />
      <line x1="144" y1="206" x2="180" y2="206" stroke="#EAE2D3" strokeWidth="3" strokeLinecap="round" />
      <line x1="216" y1="194" x2="256" y2="194" stroke="#EAE2D3" strokeWidth="3" strokeLinecap="round" />
      <line x1="216" y1="206" x2="252" y2="206" stroke="#EAE2D3" strokeWidth="3" strokeLinecap="round" />

      {/* Graduation Cap & Flame above book */}
      <path d="M200 84 L244 102 L200 120 L156 102 Z" fill="#13294B" />
      <path d="M174 110 V128 C174 136, 226 136, 226 128 V110" fill="#0C1B33" />
      <line x1="244" y1="102" x2="244" y2="132" stroke="#B48327" strokeWidth="2" strokeLinecap="round" />
      <circle cx="244" cy="134" r="4" fill="#B48327" />

      {/* Floating Milestone Badges (Est. 2017 & Knowledge) */}
      <rect x="64" y="64" width="64" height="44" rx="12" fill="#FFFFFF" stroke="#C5BBAE" strokeWidth="1.5" />
      <circle cx="82" cy="86" r="8" fill="#FBF3DB" stroke="#B48327" strokeWidth="1.5" />
      <path d="M79 86 L81 88 L85 84" stroke="#13294B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="97" y1="82" x2="117" y2="82" stroke="#13294B" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="97" y1="90" x2="113" y2="90" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />

      <rect x="272" y="64" width="64" height="44" rx="12" fill="#FFFFFF" stroke="#C5BBAE" strokeWidth="1.5" />
      <rect x="284" y="76" width="16" height="20" rx="3" fill="#13294B" />
      <circle cx="292" cy="83" r="3" fill="#FBF3DB" />
      <line x1="308" y1="82" x2="326" y2="82" stroke="#B48327" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="308" y1="90" x2="322" y2="90" stroke="#C5BBAE" strokeWidth="2" strokeLinecap="round" />

      {/* Left & Right Students */}
      <g transform="translate(56, 152)">
        <circle cx="24" cy="18" r="12" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
        <path d="M12 17 C12 6, 36 6, 36 17 Z" fill="#0C1B33" />
        <path d="M8 54 C8 36, 40 36, 40 54 L42 90 L6 90 Z" fill="#13294B" />
      </g>
      <g transform="translate(296, 152)">
        <circle cx="24" cy="18" r="12" fill="#FFFFFF" stroke="#0C1B33" strokeWidth="2" />
        <path d="M12 17 C12 6, 36 6, 36 17 Z" fill="#0C1B33" />
        <path d="M8 54 C8 36, 40 36, 40 54 L42 90 L6 90 Z" fill="#B48327" />
      </g>
    </svg>
  );
}
