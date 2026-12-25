import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Database, KeyRound, Lock, Server, ShieldCheck } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { useLanguage } from '../../context/LanguageContext';
import { UnifiedCampusVector } from '../../components/SchoolIllustrations';

const PORTALS = [
  {
    code: 'TIER 1 • MANAGEMENT',
    routeBadge: '/management',
    title: 'Principal / Super Admin',
    desc: 'School-wide authority, executive approvals, user & permission governance, financial exception sign-off, and institutional oversight.',
    to: '/login?portal=management',
    featured: true,
    highlights: ['Executive Approval Centre', 'User & Role Governance', 'Financial & Result Authority'],
  },
  {
    code: 'TIER 2 • MANAGEMENT',
    routeBadge: '/management',
    title: 'Vice Principal / Sub Super Admin',
    desc: 'Academic and operational supervision, approval workflows, timetable & syllabus oversight, and delegated Sub Admin permission management.',
    to: '/login?portal=management',
    featured: false,
    highlights: ['Academic Supervision', 'Delegated Approvals', 'Sub Admin Permissions'],
  },
  {
    code: 'TIER 3 • MANAGEMENT',
    routeBadge: '/management',
    title: 'Sub Admin / Office Staff',
    desc: 'Role-scoped operational desk with access strictly restricted to assigned modules, actions, and permitted school records.',
    to: '/login?portal=management',
    featured: false,
    highlights: ['Assigned Modules Only', 'Scoped Actions & Records', 'Admissions & Fee Counter'],
  },
  {
    code: 'FACULTY',
    routeBadge: '/teacher',
    title: 'Faculty / Teacher',
    desc: 'Assigned classes, daily student attendance registers, syllabus progress tracking, homework publishing, and subject-wise marks entry.',
    to: '/login?portal=teacher',
    featured: false,
    highlights: ['Assigned Classes', 'Attendance & Marks', 'Syllabus & Teaching'],
  },
  {
    code: 'STUDENT',
    routeBadge: '/student',
    title: 'Student',
    desc: 'Personal academics, daily attendance logs, class timetable, study materials, homework submissions, and published examination results.',
    to: '/login?portal=student',
    featured: false,
    highlights: ['Personal Academics', 'Attendance & Homework', 'Timetable & Results'],
  },
  {
    code: 'PARENT / GUARDIAN',
    routeBadge: '/parent',
    title: 'Parent / Guardian',
    desc: 'Linked children’s academic progress, attendance updates, fee ledgers & receipts, transport details, notices, and PTM appointments.',
    to: '/login?portal=parent',
    featured: false,
    highlights: ['Linked Children', 'Fees & Receipts', 'School Notices & PTM'],
  },
];

export default function PortalsPage() {
  const { t } = useLanguage();
  return (
    <PublicLayout>
      <section className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pb-6 border-b border-[#C5BBAE]">
          <div className="lg:col-span-7">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A6116] font-bold mb-2">
              SRI VIDYA E.M. HIGH SCHOOL • UNIFIED SCHOOL DIGITAL ECOSYSTEM
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#13294B] mb-3">
              Select Your Authorised Portal
            </h1>
            <p className="text-sm sm:text-base text-[#4A5568] leading-relaxed mb-5 max-w-2xl">
              Sign in through our Unified Login &amp; Authentication gateway (`/login · OTP if enabled · Password recovery`). Identity verification, role identification, and permission validation automatically route you to your authorised workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-full bg-[#13294B] text-[#FFFFFF] px-6 py-3 text-xs font-bold hover:bg-[#0C1B33] transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>Unified Sign In (/login)</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                to="/forgot-password"
                className="inline-flex items-center gap-2 rounded-full bg-[#FFFFFF] border-[1.5px] border-[#13294B] text-[#13294B] px-5 py-3 text-xs font-bold hover:bg-[#EAE2D3] transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Password Recovery</span>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 flex justify-center">
            <UnifiedCampusVector className="w-full max-w-md h-auto" />
          </div>
        </div>

        {/* Unified Auth & Connected Data Strip */}
        <div className="rounded-[1.5rem] bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#8A6116] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-[#4A5568]">
              <strong className="text-[#13294B] block mb-0.5">Unified Login &amp; Permission Validation</strong>
              Principal, Vice Principal, and Sub Admin staff share the single `/management` application with role-derived sidebars, approval boundaries, and backend RBAC enforcement.
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#8A6116] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-[#4A5568]">
              <strong className="text-[#13294B] block mb-0.5">Central Backend &amp; Connected School Data</strong>
              Students · Parents · Staff · Classes · Attendance · Timetable · Exams · Fees · Transport · Notices · Events · Documents with immutable audit logs.
            </div>
          </div>
        </div>

        {/* School Portals Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {PORTALS.map((p) => (
            <Link
              key={p.title}
              to={p.to}
              className={`rounded-[1.5rem] p-6 flex flex-col justify-between transition-all ${
                p.featured
                  ? 'bg-[#0C1B33] text-[#FFFFFF] border border-[#13294B] border-t-[3px] border-t-[#B48327] hover:bg-[#13294B]'
                  : 'bg-[#FFFFFF] text-[#13294B] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] hover:bg-[#F4EFE6]/60'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`font-mono text-[10px] uppercase tracking-wider font-bold ${
                      p.featured ? 'text-[#FBF3DB]' : 'text-[#8A6116]'
                    }`}
                  >
                    {p.code}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-2.5 py-0.5 rounded-full font-semibold ${
                      p.featured
                        ? 'bg-[#13294B] text-[#FBF3DB] border border-[#B48327]/50'
                        : 'bg-[#EAE2D3] text-[#13294B] border border-[#C5BBAE]'
                    }`}
                  >
                    {p.routeBadge}
                  </span>
                </div>
                <h2 className="text-lg font-bold tracking-tight mb-2">{t(p.title)}</h2>
                <p
                  className={`text-xs leading-relaxed mb-5 ${
                    p.featured ? 'text-[#F4EFE6]' : 'text-[#4A5568]'
                  }`}
                >
                  {p.desc}
                </p>
                <div className="flex flex-wrap gap-1.5 mb-6">
                  {p.highlights.map((h) => (
                    <span
                      key={h}
                      className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-semibold ${
                        p.featured
                          ? 'bg-[#13294B] text-[#FBF3DB] border border-[#B48327]/40'
                          : 'bg-[#FBF3DB] text-[#8A6116] border border-[#B48327]/40'
                      }`}
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>
              <div
                className={`flex items-center justify-between text-xs font-bold pt-4 border-t ${
                  p.featured ? 'border-[#FFFFFF]/15 text-[#FBF3DB]' : 'border-[#EAE2D3] text-[#13294B]'
                }`}
              >
                <span>Open Portal ({p.routeBadge})</span>
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </Link>
          ))}
        </div>

        {/* Separate Platform Administration Card */}
        <Link
          to="/login?portal=platform-admin"
          className="block rounded-[1.5rem] bg-[#EAE2D3] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-6 hover:bg-[#FBF3DB]/70 transition"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[#13294B]" />
                <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#8A6116]">
                  TECHNICAL INFRASTRUCTURE • /platform-admin
                </span>
              </div>
              <h2 className="text-lg font-bold text-[#13294B]">Platform Administration</h2>
              <p className="text-xs text-[#1A202C] leading-relaxed">
                Separate protected technical administration interface: platform overview, institutions and tenancy, privileged users, audit/security logs, health Telemetry, database backups, and gateways. Distinct from everyday school administration in `/management`.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#13294B] text-[#FFFFFF] px-5 py-2.5 text-xs font-bold shrink-0 self-start md:self-center">
              <span>Authorised Entry (/platform-admin)</span>
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
        </Link>
      </section>
    </PublicLayout>
  );
}
