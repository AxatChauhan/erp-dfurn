'use client';

import React from 'react';
import { MapPin, CheckCircle2, Camera } from 'lucide-react';
import { LeadSiteVisit, LeadSiteVisitPhoto, formatDateTimeIST } from './leadHelpers';

interface LeadSiteVisitsSectionProps {
  siteVisits?: LeadSiteVisit[];
  onPreviewPhoto?: (photo: LeadSiteVisitPhoto) => void;
}

export default function LeadSiteVisitsSection({
  siteVisits,
  onPreviewPhoto,
}: LeadSiteVisitsSectionProps) {
  if (!siteVisits || siteVisits.length === 0) {
    return (
      <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[11.5px] text-[#8B8778]">
        No field site visits logged yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {siteVisits.map((visit) => (
        <div
          key={visit.id}
          style={{
            background: '#FAF8F5',
            border: '1px solid #E5DFD3',
            borderRadius: 8,
            padding: '10px 12px',
          }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-[11.5px] font-bold text-[#000000]">
              <MapPin size={13} className="text-[#FF7700]" />
              <span>{visit.visitCode}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F4F1EC] text-[#333333] border border-[#DCD5C4]">
                {visit.status}
              </span>
              {visit.isGeofenceVerified && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#15803D]">
                  <CheckCircle2 size={11} />
                  Geofence Verified
                </span>
              )}
            </div>
            <span className="text-[10.5px] text-[#8B8778]">
              {visit.checkedInAt ? `Checked in ${formatDateTimeIST(visit.checkedInAt)}` : `Scheduled ${formatDateTimeIST(visit.scheduledAt)}`}
            </span>
          </div>

          <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-[#444444]">
            <div>
              <span className="text-[#8B8778]">Property: </span>
              <span className="font-semibold">{visit.propertyType || '–'}</span>
            </div>
            <div>
              <span className="text-[#8B8778]">Readiness: </span>
              <span className="font-semibold">{visit.siteReadiness || '–'}</span>
            </div>
            <div>
              <span className="text-[#8B8778]">Met: </span>
              <span className="font-semibold">
                {visit.metContactName ? `${visit.metContactName}${visit.metContactRole ? ` (${visit.metContactRole})` : ''}` : '–'}
              </span>
            </div>
          </div>

          {visit.visitNotes && (
            <div className="mt-2 text-[11.5px] text-[#333333] bg-white px-2.5 py-1.5 rounded border border-[#EAE4D8]">
              {visit.visitNotes}
            </div>
          )}

          {visit.photos && visit.photos.length > 0 && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              {visit.photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onPreviewPhoto?.(photo)}
                  className="group relative rounded-md overflow-hidden border border-[#DCD5C4] hover:border-[#000000] transition"
                  style={{ width: 64, height: 64, cursor: 'pointer', padding: 0, background: '#EAE4D8' }}
                  title={photo.caption || photo.originalName || 'View site photo'}
                >
                  <img
                    src={photo.url}
                    alt={photo.caption || photo.originalName || 'Site photo'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white rounded p-0.5">
                    <Camera size={10} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
