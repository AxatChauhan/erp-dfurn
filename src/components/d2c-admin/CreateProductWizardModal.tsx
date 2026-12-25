'use client';

import React, { useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { toast } from 'sonner';
import MilestoneWizardShell, { type WizardStepDef } from '@/components/ui/MilestoneWizardShell';
import { BlockingSaveOverlay, PillToggle } from './AdminUIPrimitives';

interface CategoryOption {
  id: string;
  slug: string;
  name: string;
  spaceName: string;
}

interface MasterProductOption {
  id: string;
  code: string;
  name: string;
}

const STEPS: WizardStepDef[] = [
  { id: 'identity', label: 'Identity', title: 'Product & Category' },
  { id: 'dimensions', label: 'Dimensions', title: 'Initial Size (L × B × H mm)' },
  { id: 'settings', label: 'Defaults', title: 'Fabric & Storefront Options' },
];

export default function CreateProductWizardModal({
  categories,
  masterProducts,
  defaultCategoryId,
  onCreated,
  onClose,
}: {
  categories: CategoryOption[];
  masterProducts: MasterProductOption[];
  defaultCategoryId?: string;
  onCreated: (slug: string) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [tagline, setTagline] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCategoryId || categories[0]?.id || '');
  const [masterProductId, setMasterProductId] = useState('');
  const [kind, setKind] = useState('sofa');
  const [materialFamily, setMaterialFamily] = useState('Boucle');

  const [sizeCode, setSizeCode] = useState('3s');
  const [sizeLabel, setSizeLabel] = useState('3-Seater');
  const [lMm, setLMm] = useState('2100');
  const [bMm, setBMm] = useState('950');
  const [hMm, setHMm] = useState('780');

  const [ownFabricSend, setOwnFabricSend] = useState<'yes' | 'no'>('no');
  const [ownFabricCollect, setOwnFabricCollect] = useState<'yes' | 'no'>('no');
  const [allowExtended, setAllowExtended] = useState<'yes' | 'no'>('yes');

  const handleNext = () => {
    setErrorMsg(null);
    if (step === 0 && (!name.trim() || !categoryId)) {
      setErrorMsg('Enter a product name and choose a category.');
      return;
    }
    if (step === 1 && (!(Number(lMm) > 0) || !(Number(bMm) > 0) || !(Number(hMm) > 0))) {
      setErrorMsg('Enter valid L, B, and H dimensions in mm.');
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || undefined,
          tagline: tagline.trim(),
          categoryId,
          masterProductId: masterProductId || null,
          kind,
          materialFamily,
          ownFabricSend: ownFabricSend === 'yes',
          ownFabricCollect: ownFabricCollect === 'yes',
          allowExtendedFabricBooks: allowExtended === 'yes',
          sizes: [
            {
              code: sizeCode.trim() || 'std',
              label: sizeLabel.trim() || 'Standard',
              lMm: Number(lMm),
              bMm: Number(bMm),
              hMm: Number(hMm),
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not create product.');
        return;
      }
      toast.success(`Created ${data.product.name}`);
      onCreated(data.product.slug);
    } catch {
      setErrorMsg('Network error while creating product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BlockingSaveOverlay active={saving} label="Creating D2C product..." />
      <MilestoneWizardShell
        title="New D2C Product"
        icon={PackagePlus}
        steps={STEPS}
        step={step}
        onStepChange={setStep}
        onBack={() => setStep((s) => Math.max(0, s - 1))}
        onNext={handleNext}
        onClose={onClose}
        onSubmit={handleSubmit}
        submitLabel="Create Product"
        isSubmitting={saving}
        errorMsg={errorMsg}
      >
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                Product Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Serene Curve Modular Sofa"
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13.5px] focus:outline-none focus:border-[#FF7700]"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  Category *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.spaceName} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  URL Slug (optional)
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="auto-generated from name"
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                Tagline
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Short architectural summary for product cards"
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                Link to ERP Master Product (optional)
              </label>
              <select
                value={masterProductId}
                onChange={(e) => setMasterProductId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
              >
                <option value="">Standalone D2C listing</option>
                {masterProducts.map((mp) => (
                  <option key={mp.id} value={mp.id}>
                    {mp.name} ({mp.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  Size Code
                </label>
                <input
                  type="text"
                  value={sizeCode}
                  onChange={(e) => setSizeCode(e.target.value)}
                  placeholder="3s or std"
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  Size Label
                </label>
                <input
                  type="text"
                  value={sizeLabel}
                  onChange={(e) => setSizeLabel(e.target.value)}
                  placeholder="3-Seater"
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  L (Length mm) *
                </label>
                <input
                  type="number"
                  value={lMm}
                  onChange={(e) => setLMm(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  B (Breadth mm) *
                </label>
                <input
                  type="number"
                  value={bMm}
                  onChange={(e) => setBMm(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  H (Height mm) *
                </label>
                <input
                  type="number"
                  value={hMm}
                  onChange={(e) => setHMm(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  Piece Kind
                </label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                >
                  <option value="sofa">Sofa</option>
                  <option value="lounge">Lounge Chair</option>
                  <option value="outsofa">Outdoor Sofa / Daybed</option>
                  <option value="outchair">Outdoor Chair</option>
                  <option value="outtable">Outdoor Table</option>
                  <option value="coffee">Coffee / Side Table</option>
                  <option value="bed">Bed</option>
                  <option value="desk">Desk / Study</option>
                  <option value="swing">Swing</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  Material Family
                </label>
                <select
                  value={materialFamily}
                  onChange={(e) => setMaterialFamily(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                >
                  <option value="Boucle">Boucle</option>
                  <option value="Outdoor Acrylic">Outdoor Acrylic</option>
                  <option value="Star Rope">Star Rope</option>
                  <option value="Flat Wicker">Flat Wicker</option>
                  <option value="Solid Timber">Solid Timber</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <span className="block text-[12px] font-semibold text-[#333333]">
                Allow Customer Own Fabric (Send to Workshop)?
              </span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={ownFabricSend}
                onChange={setOwnFabricSend}
              />
            </div>
            <div className="space-y-1.5">
              <span className="block text-[12px] font-semibold text-[#333333]">
                Offer Doorstep Fabric Collection (Ahmedabad)?
              </span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={ownFabricCollect}
                onChange={setOwnFabricCollect}
              />
            </div>
            <div className="space-y-1.5">
              <span className="block text-[12px] font-semibold text-[#333333]">
                Enable Extended 17 Master Fabric Books?
              </span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes (with tier surcharges)' },
                  { value: 'no', label: 'Curated Studio Shades Only' },
                ]}
                value={allowExtended}
                onChange={setAllowExtended}
              />
            </div>
          </div>
        )}
      </MilestoneWizardShell>
    </>
  );
}
