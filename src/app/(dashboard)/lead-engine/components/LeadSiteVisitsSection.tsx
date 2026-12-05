'use client';

import React from 'react';
import { MapPin, CheckCircle2, Camera, Package, Ruler } from 'lucide-react';
import {
  LeadSiteVisit,
  LeadSiteVisitPhoto,
  formatDateTimeIST,
  normalizeSiteVisitMeasurements,
  normalizeSiteVisitProducts,
} from './leadHelpers';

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
      {siteVisits.map((visit) => {
        const products = normalizeSiteVisitProducts(visit.productRequirements);
        const rawProds = Array.isArray(visit.productRequirements) ? visit.productRequirements : [];
        const measurements = normalizeSiteVisitMeasurements(visit.measurements);

        return (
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
                {visit.checkedInAt
                  ? `Checked in ${formatDateTimeIST(visit.checkedInAt)}`
                  : `Scheduled ${formatDateTimeIST(visit.scheduledAt)}`}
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
                  {visit.metContactName
                    ? `${visit.metContactName}${visit.metContactRole ? ` (${visit.metContactRole})` : ''}`
                    : '–'}
                </span>
              </div>
            </div>

            {(visit.liftAvailable !== undefined ||
              visit.loadingBayAccess !== undefined ||
              visit.powerReady !== undefined ||
              visit.floorPlanAvailable !== undefined) && (
              <div className="mt-2 flex items-center gap-1.5 flex-wrap text-[10px]">
                <span className="px-2 py-0.5 rounded bg-white border border-[#EAE4D8] text-[#444444]">
                  Lift: <strong>{visit.liftAvailable ? 'Yes' : 'No'}</strong>
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-[#EAE4D8] text-[#444444]">
                  Loading Bay: <strong>{visit.loadingBayAccess ? 'Yes' : 'No'}</strong>
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-[#EAE4D8] text-[#444444]">
                  Power: <strong>{visit.powerReady ? 'Ready' : 'Pending'}</strong>
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-[#EAE4D8] text-[#444444]">
                  Floor Plan: <strong>{visit.floorPlanAvailable ? 'Available' : 'Pending'}</strong>
                </span>
              </div>
            )}

            {/* Scoped Products Added During Visit */}
            {products.length > 0 && (
              <div className="mt-2.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B8778] mb-1.5 inline-flex items-center gap-1">
                  <Package size={11} className="text-[#FF7700]" />
                  <span>Scoped Products ({products.length})</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {products.map((prod, idx) => {
                    const rawMatch = rawProds[idx] || {};
                    const thumb = rawMatch.thumbnail || null;
                    const unitPrice = rawMatch.unitPrice != null ? Number(rawMatch.unitPrice) : null;
                    return (
                      <div
                        key={`${visit.id}-prod-${idx}`}
                        className="flex items-center justify-between gap-2.5 p-2 rounded-lg bg-white border border-[#EAE4D8]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={prod.productName}
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 6,
                                objectFit: 'cover',
                                border: '1px solid #EAE4D8',
                                flexShrink: 0,
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 6,
                                background: '#FAF8F5',
                                border: '1px solid #EAE4D8',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              <Package size={15} className="text-[#8B8778]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[12px] font-bold text-[#000000]">
                                {prod.productName}
                              </span>
                              {prod.productCode && (
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#DCD5C4] text-[#555555]">
                                  {prod.productCode}
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] text-[#666258] font-mono mt-0.5">
                              {prod.dimensionsLabel || 'Dimensions pending'}
                              {prod.notes ? ` · ${prod.notes}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="inline-block px-2 py-0.5 rounded bg-[#000000] text-[#FFFFFF] text-[11px] font-bold">
                            Qty: {prod.quantity}
                          </span>
                          {unitPrice !== null && unitPrice > 0 && (
                            <div className="text-[10px] text-[#666258] mt-0.5">
                              ₹{(unitPrice * prod.quantity).toLocaleString('en-IN')}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Room / Site Measurements */}
            {measurements.length > 0 && (
              <div className="mt-2.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B8778] mb-1.5 inline-flex items-center gap-1">
                  <Ruler size={11} className="text-[#FF7700]" />
                  <span>Room Measurements ({measurements.length})</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {measurements.map((m, idx) => (
                    <div
                      key={`${visit.id}-meas-${idx}`}
                      className="p-2 rounded-lg bg-white border border-[#EAE4D8] text-[11px]"
                    >
                      <div className="font-bold text-[#000000]">{m.areaName}</div>
                      <div className="font-mono text-[#555555] mt-0.5">
                        {m.dimensionsLabel || '–'}
                        {m.quantity > 1 ? ` · Qty ${m.quantity}` : ''}
                      </div>
                      {m.notes && <div className="text-[#666258] mt-0.5">{m.notes}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                    style={{
                      width: 64,
                      height: 64,
                      cursor: 'pointer',
                      padding: 0,
                      background: '#EAE4D8',
                    }}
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
        );
      })}
    </div>
  );
}
