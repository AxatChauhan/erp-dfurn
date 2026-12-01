import fs from 'fs';
import path from 'path';

const filePath = path.join(process.cwd(), 'src', 'app', '(dashboard)', 'lead-engine', 'page.tsx');
let code = fs.readFileSync(filePath, 'utf8');

// 1. Accordion clt-x-row for Non-Admin
const accStartMarker = `{/* Accordion Row Expansion (.clt-x-row) */}`;
const accTdMarker = `<td colSpan={6} style={{ padding: '12px 14px 16px', verticalAlign: 'top' }}>`;

const accStartIdx = code.indexOf(accStartMarker);
if (accStartIdx !== -1) {
  const tdIdx = code.indexOf(accTdMarker, accStartIdx);
  if (tdIdx !== -1) {
    // Find the end of this accordion row: </tr> before {activeCallSession && callPhase === 'IN_CALL'
    const inCallMarker = `{activeCallSession && callPhase === 'IN_CALL'`;
    const inCallIdx = code.indexOf(inCallMarker, tdIdx);
    if (inCallIdx !== -1) {
      const beforeInCall = code.slice(0, inCallIdx);
      const afterInCall = code.slice(inCallIdx);
      const lastTrIdx = beforeInCall.lastIndexOf('</tr>');
      
      const adminTdContent = code.slice(tdIdx + accTdMarker.length, lastTrIdx);
      
      const dialerTdContent = `
                          <div className="clt-x-in">
                            <div className="clt-x-inner">
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                                
                                {/* Card 1: Verified Multi-Line Contact Directory */}
                                <div style={{ background: '#FFFFFF', padding: 14, borderRadius: 8, border: '1px solid #E5DFD3' }}>
                                  <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <Phone size={12} style={{ color: '#FF7700' }} /> VERIFIED CONTACT DIRECTORY
                                  </div>
                                  
                                  {(lead.primaryDecisionMaker?.name || lead.contactPerson) && (
                                    <div style={{ marginBottom: 10, padding: '6px 8px', background: '#FAF8F5', borderRadius: 6, border: '1px solid #E5DFD3' }}>
                                      <div style={{ fontSize: 12, fontWeight: 500, color: '#111111' }}>
                                        {lead.primaryDecisionMaker?.name || lead.contactPerson}
                                      </div>
                                      <div style={{ fontSize: 10, color: '#8B8778' }}>
                                        {lead.primaryDecisionMaker?.title || 'Management / Decision Maker'}
                                      </div>
                                    </div>
                                  )}

                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    {(lead.socialLinks?.allLabeledPhones && lead.socialLinks.allLabeledPhones.length > 0
                                      ? lead.socialLinks.allLabeledPhones
                                      : [{ number: lead.phone || '', label: 'Direct Line' }]
                                    ).filter(p => p.number).map((p, pIdx) => (
                                      <div key={pIdx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', borderRadius: 6, background: '#FAF8F5', border: '1px solid #E5DFD3' }}>
                                        <div>
                                          <div style={{ fontSize: 11.5, fontWeight: 700, fontFamily: 'monospace', color: '#111111' }}>
                                            {formatPhoneForDisplay(p.number)}
                                          </div>
                                          <div style={{ fontSize: 9.5, color: '#8B8778' }}>{p.label || 'Direct Line'}</div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                          {!lead.doNotCall && (
                                            <button
                                              type="button"
                                              className="le-dial-btn"
                                              onClick={() => dispatchMobileCall(lead, p.number)}
                                              title="Dial on Android Handset"
                                              style={{ padding: '3px 8px', fontSize: 10 }}
                                            >
                                              <PhoneCall size={10} /> Call
                                            </button>
                                          )}
                                          {!lead.doNotCall && (
                                            <button
                                              type="button"
                                              className="le-wa-btn"
                                              onClick={() => openWhatsAppPitch(lead, p.number)}
                                              title="Send WhatsApp Pitch"
                                              style={{ padding: '3px 8px', fontSize: 10 }}
                                            >
                                              <Send size={10} /> WA
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Card 2: Commercial Pitch Script */}
                                <div style={{ background: '#FFFFFF', padding: 14, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                                      <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 5 }}>
                                        <Sparkles size={12} style={{ color: '#FF7700' }} /> COMMERCIAL PITCH SCRIPT
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const pitch = lead.socialLinks?.pitchHook || \`Hello, contacting you from D'furn Modular Systems Ahmedabad. We manufacture factory-direct commercial workstations.\`;
                                          navigator.clipboard.writeText(pitch);
                                          setCopiedPitchId(lead.id);
                                          toast.success('Pitch script copied!');
                                          setTimeout(() => setCopiedPitchId(null), 2000);
                                        }}
                                        style={{ background: '#FAF8F5', border: '1px solid #DCD5C4', borderRadius: 5, padding: '2px 7px', fontSize: 10, fontWeight: 600, color: '#333333', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                      >
                                        {copiedPitchId === lead.id ? <Check size={10} style={{ color: '#16A34A' }} /> : <Copy size={10} />}
                                        <span>{copiedPitchId === lead.id ? 'Copied' : 'Copy Pitch'}</span>
                                      </button>
                                    </div>
                                    <div style={{ fontSize: 11.5, color: '#333333', lineHeight: 1.45, background: '#FAF8F5', padding: '10px 12px', borderRadius: 6, border: '1px solid #E5DFD3', fontStyle: 'italic' }}>
                                      "{lead.socialLinks?.pitchHook || \`Hello \${lead.primaryDecisionMaker?.name || 'Sir/Madam'}, I am contacting you from D'furn Modular Systems Ahmedabad. We manufacture factory-direct ergonomic linear workstations for commercial offices in Ahmedabad. Sharing our 2026 Commercial Catalog.\`}"
                                    </div>
                                    {lead.scaleSummary && (
                                      <div style={{ marginTop: 10, fontSize: 11, color: '#666666', display: 'flex', alignItems: 'center', gap: 5 }}>
                                        <Building2 size={12} style={{ color: '#FF7700' }} />
                                        <span>{lead.scaleSummary}</span>
                                      </div>
                                    )}
                                  </div>
                                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #F0ECE4' }}>
                                    <button
                                      type="button"
                                      onClick={() => openWhatsAppPitch(lead)}
                                      style={{ width: '100%', padding: '6px 10px', borderRadius: 6, background: '#E8F7EE', border: '1px solid #C3E6D0', color: '#1E7E44', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                                    >
                                      <Send size={11} /> WhatsApp Pitch Script
                                    </button>
                                  </div>
                                </div>

                                {/* Card 3: Quick Conversion Action */}
                                <div style={{ background: '#FFFFFF', padding: 14, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                                      <CheckCircle size={12} style={{ color: '#0284C7' }} /> CONVERT TO ENQUIRY
                                    </div>
                                    <p style={{ fontSize: 11.5, color: '#666666', lineHeight: 1.4, margin: 0 }}>
                                      When the prospect confirms interest or requests a quotation, convert immediately into an active ERP Enquiry in 1 click.
                                    </p>
                                    {lead.bossNotes && (
                                      <div style={{ marginTop: 10, background: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: 6, padding: '6px 10px', fontSize: 11, color: '#78350F' }}>
                                        <strong>Admin Note:</strong> {lead.bossNotes}
                                      </div>
                                    )}
                                  </div>
                                  <div style={{ marginTop: 12 }}>
                                    {lead.convertedEnquiry ? (
                                      <div style={{ padding: '8px 12px', borderRadius: 6, background: '#F1F5F9', border: '1px solid #CBD5E1', color: '#1E293B', fontSize: 12, fontWeight: 700, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                                        <CheckCircle size={13} style={{ color: '#0284C7' }} />
                                        <span>Active Enquiry #{lead.convertedEnquiry.enquiryNumber}</span>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => convertToEnquiry(lead.id)}
                                        disabled={convertingId === lead.id}
                                        style={{ width: '100%', padding: '9px 14px', borderRadius: 6, background: '#FF7700', color: '#FFFFFF', fontSize: 12, fontWeight: 800, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                                      >
                                        <Plus size={13} />
                                        <span>{convertingId === lead.id ? 'Converting...' : '+ Convert to Active Enquiry'}</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>`;

      const branchedAccordion = `{effectiveIsAdmin ? (
                          <td colSpan={6} style={{ padding: '12px 14px 16px', verticalAlign: 'top' }}>${adminTdContent}</td>
                        ) : (
                          <td colSpan={4} style={{ padding: '12px 14px 16px', verticalAlign: 'top' }}>${dialerTdContent}</td>
                        )}`;

      code = code.slice(0, tdIdx) + branchedAccordion + code.slice(lastTrIdx);
      console.log('Accordion row successfully branched for Admin vs Non-Admin.');
    }
  }
}

// 2. Enhance Post-Call HUD Modal with AI Auto-Disposition Banner and Controls
const hudOutcomeButtonsMarker = `{/* 6 Quick Shortcut Buttons */}`;
const hudOutcomeIdx = code.indexOf(hudOutcomeButtonsMarker);
if (hudOutcomeIdx !== -1) {
  const aiHudBanner = `{/* D'furn Dialer & Sync Audio AI Auto-Disposition Banner */}
              {activeCallSession.aiDispositionReady && (
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '8px 12px', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: '#166534' }}>
                    <Sparkles size={13} style={{ color: '#16A34A' }} />
                    <span>D'furn Dialer & Sync AI Auto-Disposed</span>
                  </div>
                  <span style={{ fontSize: 10, color: '#15803D', fontWeight: 600 }}>0s typing required</span>
                </div>
              )}

              {/* Call Transcription Dialogue Snippet */}
              {activeCallSession.transcription && (
                <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '7px 10px', marginBottom: 12, fontSize: 11, color: '#444444' }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 2 }}>Call Audio Transcription</div>
                  <div>{activeCallSession.transcription}</div>
                </div>
              )}

              {/* Trigger / Re-run AI Disposition Button */}
              <div style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={handleTriggerAiAutoDisposition}
                  disabled={isAutoDisposing}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 10px',
                    borderRadius: 6,
                    background: activeCallSession.aiDispositionReady ? '#F4F1EC' : '#FFFBEB',
                    border: activeCallSession.aiDispositionReady ? '1px solid #DCD5C4' : '1px solid #FCD34D',
                    color: activeCallSession.aiDispositionReady ? '#444444' : '#92400E',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={12} style={{ color: '#FF7700' }} />
                  <span>{isAutoDisposing ? 'Transcribing & Analyzing Call Audio...' : activeCallSession.aiDispositionReady ? 'Re-analyze Audio with AI' : "Run D'furn AI Auto-Disposition"}</span>
                </button>
              </div>

              `;
  code = code.slice(0, hudOutcomeIdx) + aiHudBanner + code.slice(hudOutcomeIdx);
  console.log('Post-call HUD modal enhanced with AI auto-disposition banner and controls.');
}

// 3. Add Follow-Up Date/Time input to Post-Call HUD
const hudNotesMarker = `{/* Quick Note */}`;
const hudNotesIdx = code.indexOf(hudNotesMarker);
if (hudNotesIdx !== -1) {
  const followUpInput = `
              {/* Follow Up Date Picker if Outcome is FOLLOW_UP or suggested */}
              {(hudOutcome === 'FOLLOW_UP' || hudOutcome === 'BUSY_CALLBACK' || hudFollowUpDate) && (
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 4 }}>
                    Suggested Next Follow-Up Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    value={hudFollowUpDate}
                    onChange={e => setHudFollowUpDate(e.target.value)}
                    style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 12 }}
                  />
                </div>
              )}`;
  // Insert before Auto Advance Checkbox
  const autoAdvanceMarker = `{/* Auto Advance Checkbox */}`;
  const autoAdvanceIdx = code.indexOf(autoAdvanceMarker, hudNotesIdx);
  if (autoAdvanceIdx !== -1) {
    code = code.slice(0, autoAdvanceIdx) + followUpInput + '\n\n              ' + code.slice(autoAdvanceIdx);
    console.log('Follow-Up Date Picker added to HUD modal.');
  }
}

// 4. Branch Deep Intel Modal for Non-Admin
const inspectModalMarker = `{/* 10. FULL 0MS DEEP INTEL DOSSIER (MODAL) */}`;
const inspectIdx = code.indexOf(inspectModalMarker);
if (inspectIdx !== -1) {
  const inspectOpenMarker = `{inspectLead && (`;
  const inspectOpenIdx = code.indexOf(inspectOpenMarker, inspectIdx);
  if (inspectOpenIdx !== -1) {
    // Branch on effectiveIsAdmin
    const nonAdminModal = `{inspectLead && !effectiveIsAdmin && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <div style={{ background: '#FFFFFF', borderRadius: 14, maxWidth: 640, width: '100%', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #E5DFD3', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', padding: 22 }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', borderBottom: '1px solid #F0ECE4', paddingBottom: 12, marginBottom: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 style={{ fontSize: 18, fontWeight: 800, color: '#000000', margin: 0 }}>{inspectLead.companyName}</h2>
                    <span className="cd-st cd-st-done">Tier {inspectLead.leadTier}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#8B8778', marginTop: 3 }}>
                    <span>{inspectLead.leadCode}</span> - <span>{inspectLead.city}</span> - <span>{inspectLead.category.replace(/_/g, ' ')}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectLead(null)}
                  style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer', padding: 4 }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Decision Maker & Telephony Section */}
              <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14, marginBottom: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <UserCheck size={13} style={{ color: '#16A34A' }} /> KEY CONTACT &amp; DEPARTMENT LINES
                </div>

                {(inspectLead.primaryDecisionMaker?.name || inspectLead.contactPerson) && (
                  <div style={{ marginBottom: 10, padding: '8px 10px', background: '#FFFFFF', borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: '#111111' }}>
                      {inspectLead.primaryDecisionMaker?.name || inspectLead.contactPerson}
                    </div>
                    <div style={{ fontSize: 11, color: '#8B8778' }}>
                      {inspectLead.primaryDecisionMaker?.title || 'Decision Maker'}
                    </div>
                    {inspectLead.email && (
                      <div style={{ fontSize: 11, color: '#0369A1', marginTop: 4 }}>
                        {inspectLead.email}
                      </div>
                    )}
                  </div>
                )}

                {/* Multi-line Telephony */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(inspectLead.socialLinks?.allLabeledPhones && inspectLead.socialLinks.allLabeledPhones.length > 0
                    ? inspectLead.socialLinks.allLabeledPhones
                    : [{ number: inspectLead.phone || '', label: 'Primary Line' }]
                  ).filter(p => p.number).map((p, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#FFFFFF', borderRadius: 6, border: '1px solid #E5DFD3' }}>
                      <div>
                        <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12, color: '#111111' }}>
                          {formatPhoneForDisplay(p.number)}
                        </span>
                        <span style={{ fontSize: 10, color: '#8B8778', marginLeft: 8 }}>{p.label || 'Direct'}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        {!inspectLead.doNotCall && (
                          <button
                            type="button"
                            className="le-dial-btn"
                            onClick={() => dispatchMobileCall(inspectLead, p.number)}
                            style={{ padding: '3px 8px', fontSize: 10 }}
                          >
                            <PhoneCall size={10} /> Call
                          </button>
                        )}
                        {!inspectLead.doNotCall && (
                          <button
                            type="button"
                            className="le-wa-btn"
                            onClick={() => openWhatsAppPitch(inspectLead, p.number)}
                            style={{ padding: '3px 8px', fontSize: 10 }}
                          >
                            <Send size={10} /> WA
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Commercial Pitch Script */}
              <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14, marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Sparkles size={13} style={{ color: '#FF7700' }} /> PITCH SCRIPT FOR DIALERS
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const pitch = inspectLead.socialLinks?.pitchHook || \`Hello, sharing D'furn Modular Systems catalog for \${inspectLead.companyName}.\`;
                      navigator.clipboard.writeText(pitch);
                      toast.success('Pitch script copied!');
                    }}
                    style={{ background: '#FFFFFF', border: '1px solid #DCD5C4', borderRadius: 5, padding: '3px 8px', fontSize: 10.5, fontWeight: 600, color: '#333333', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Copy size={11} /> Copy Pitch
                  </button>
                </div>
                <div style={{ fontSize: 12, color: '#333333', lineHeight: 1.5, background: '#FFFFFF', padding: '10px 12px', borderRadius: 6, border: '1px solid #E5DFD3', fontStyle: 'italic' }}>
                  "{inspectLead.socialLinks?.pitchHook || \`Hello \${inspectLead.primaryDecisionMaker?.name || 'Sir/Madam'}, I am contacting you from D'furn Modular Systems Ahmedabad. We manufacture factory-direct ergonomic linear workstations for commercial offices in Ahmedabad. Sharing our 2026 Commercial Catalog.\`}"
                </div>
              </div>

              {/* Facility & Need */}
              {inspectLead.scaleSummary && (
                <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14, marginBottom: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Building2 size={13} style={{ color: '#FF7700' }} /> PREMISES &amp; SCALE
                  </div>
                  <div style={{ fontSize: 12, color: '#333333' }}>{inspectLead.scaleSummary}</div>
                  {inspectLead.employeeCount && (
                    <div style={{ fontSize: 11, color: '#666666', marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Users size={11} style={{ color: '#8B8778' }} />
                      <span>Headcount: {inspectLead.employeeCount}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Conversion Footer */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid #F0ECE4', paddingTop: 14 }}>
                <button
                  type="button"
                  onClick={() => setInspectLead(null)}
                  style={{ padding: '8px 14px', borderRadius: 8, background: '#FFFFFF', border: '1px solid #DCD5C4', color: '#555555', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                >
                  Close
                </button>
                {inspectLead.convertedEnquiry ? (
                  <div style={{ padding: '8px 14px', borderRadius: 8, background: '#F1F5F9', border: '1px solid #CBD5E1', color: '#1E293B', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircle size={13} style={{ color: '#0284C7' }} />
                    <span>Active Enquiry #{inspectLead.convertedEnquiry.enquiryNumber}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      convertToEnquiry(inspectLead.id);
                      setInspectLead(null);
                    }}
                    style={{ padding: '8px 16px', borderRadius: 8, background: '#FF7700', color: '#FFFFFF', border: 'none', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
                  >
                    <Plus size={13} />
                    <span>+ Convert to Active Enquiry</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        `;
    code = code.slice(0, inspectOpenIdx) + nonAdminModal + `{inspectLead && effectiveIsAdmin && (` + code.slice(inspectOpenIdx + inspectOpenMarker.length);
    console.log('Deep Intel modal branched for Admin vs Non-Admin.');
  }
}

fs.writeFileSync(filePath, code, 'utf8');
console.log('Final polish complete.');
