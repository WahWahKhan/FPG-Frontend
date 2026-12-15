// components/checkout/ShippingForm.tsx
// REFACTOR PHASE 3 - EXTRACTED FROM checkout.tsx
// Shipping details form with validation and activation code triggers

import { markInternalDevice } from '../../lib/internalDevice';
import { useState } from 'react';
// Direct import (not lib/invoice/index) so the checkout bundle doesn't pull in jsPDF.
import { COMPANY_INFO } from '../../lib/invoice/invoice-config';
import type { Fulfilment } from '../../lib/checkout/order-contract';
import {
  STATES,
  DEVELOPER_MODE_PREFIX,
  DEVELOPER_MODE_DEMO_DATA,
  INVOICE_BUILDER_CODE,
  CART_EMAIL_CODE
} from '../../lib/checkout/checkout-config';
import {
  ShippingDetails,
  ValidationErrors,
  validateField,
  validateAllFields,
  hasValidationErrors,
  createEmptyShippingDetails
} from '../../lib/checkout/form-validation';

interface ShippingFormProps {
  /** Callback when form is valid and user clicks Continue */
  onContinue: (shippingDetails: ShippingDetails) => void;
  /** Optional initial shipping details (for editing) */
  initialDetails?: ShippingDetails;
  /** Callback when developer mode is activated. Receives the typed secret code
   *  (the text after the prefix) to forward to the server for validation. */
  onDeveloperModeActivated?: (code: string) => void;
  /** Callback when invoice builder mode is activated */
  onInvoiceBuilderActivated?: () => void;
  /** Callback when cart email mode is activated */
  onCartEmailActivated?: () => void;
  /** Delivery or "Pick up from our store" (owned by checkout.tsx so totals update). */
  fulfilment?: Fulfilment;
  onFulfilmentChange?: (fulfilment: Fulfilment) => void;
}

export default function ShippingForm({ 
  onContinue, 
  initialDetails,
  onDeveloperModeActivated,
  onInvoiceBuilderActivated,
  onCartEmailActivated,
  fulfilment = 'delivery',
  onFulfilmentChange
}: ShippingFormProps) {
  const isPickup = fulfilment === 'pickup';
  // Form state
  const [shippingDetails, setShippingDetails] = useState<ShippingDetails>(
    initialDetails || createEmptyShippingDetails()
  );
  
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [formSubmitAttempted, setFormSubmitAttempted] = useState(false);

  // ============================================================================
  // FIELD CHANGE HANDLERS WITH ACTIVATION CODE DETECTION
  // ============================================================================

  const handleFieldChange = (name: keyof ShippingDetails, value: string) => {
    // ============================================================================
    // ACTIVATION CODE 2: Invoice Builder (20162026)
    // ============================================================================
    if (name === 'name' && value === INVOICE_BUILDER_CODE) {
      // Staff device: stop GA4 / Meta tracking here from now on.
      markInternalDevice();
      if (onInvoiceBuilderActivated) {
        onInvoiceBuilderActivated();
      }
      
      // Open invoice builder in new window
      window.open('/invoice-builder', '_blank');
      
      alert('📄 Invoice Builder Mode Activated!\n\nInvoice builder opened in new window.\nYou can now create custom invoices for customers.');
      
      // Clear the field
      setShippingDetails(prev => ({ ...prev, name: '' }));
      return;
    }
    
    // ============================================================================
    // ACTIVATION CODE 3: Cart Email (FPG or fpg)
    // ============================================================================
    if (name === 'name' && value.toUpperCase() === CART_EMAIL_CODE) {
      if (onCartEmailActivated) {
        onCartEmailActivated();
      }
      
      alert('📧 Cart Email Mode Activated!\n\nFill in your details and click "Send Cart to Supplier" to send your cart for assistance.');
      
      // Clear the field
      setShippingDetails(prev => ({ ...prev, name: '' }));
      return;
    }
    
    // Regular field update
    setShippingDetails(prev => ({
      ...prev,
      [name]: value
    }));

    // Show validation errors only after first submit attempt
    if (formSubmitAttempted) {
      const error = validateField(name, value);
      setErrors(prev => ({
        ...prev,
        [name]: error
      }));
    }
  };

  // Developer mode activates only on an explicit commit (Enter or blur) so the
  // full secret can be typed after the "dev:" prefix without being interrupted.
  const tryActivateDeveloperMode = (value: string): boolean => {
    if (!value.startsWith(DEVELOPER_MODE_PREFIX)) return false;
    const devSecret = value.slice(DEVELOPER_MODE_PREFIX.length).trim();
    if (!devSecret) return false;

    // Staff device: a test order must never be reported as a real purchase.
    markInternalDevice();
    setShippingDetails(DEVELOPER_MODE_DEMO_DATA);
    if (onDeveloperModeActivated) {
      onDeveloperModeActivated(devSecret);
    }
    alert('🔧 Developer Mode UI activated.\n\nDemo shipping details auto-filled. Test pricing will apply ONLY if your code is valid on the server; otherwise the full price is charged.');
    return true;
  };

  const handleFieldBlur = (name: keyof ShippingDetails) => {
    if (name === 'name' && tryActivateDeveloperMode(shippingDetails.name)) {
      return;
    }
    if (formSubmitAttempted) {
      const error = validateField(name, shippingDetails[name]);
      setErrors(prev => ({
        ...prev,
        [name]: error
      }));
    }
  };

  // ============================================================================
  // FORM SUBMISSION
  // ============================================================================

  const handleSubmit = () => {
    setFormSubmitAttempted(true);
    
    const validationErrors = validateAllFields(shippingDetails, fulfilment);
    setErrors(validationErrors);
    
    if (!hasValidationErrors(validationErrors)) {
      console.log('Shipping form valid, proceeding to payment');
      // Pickup: no delivery address is sent anywhere (blank, never "Select State").
      onContinue(isPickup
        ? { ...shippingDetails, address: '', suburb: '', state: '', postcode: '' }
        : shippingDetails);
    } else {
      console.log('Shipping form has errors:', validationErrors);
      alert('Please fill in all required fields correctly.');
    }
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
      <h2 className="text-2xl font-bold mb-4 text-gray-800">{isPickup ? 'Your Details' : 'Shipping Details'}</h2>

      {/* Delivery or "Pick up from our store" */}
      <fieldset className="mb-5">
        <legend className="block text-sm font-bold text-gray-700 mb-2">How would you like to get your order?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            { value: 'delivery', title: 'Deliver to my address', note: 'Shipping is added at checkout' },
            { value: 'pickup', title: 'Pick up from our store', note: `Free. ${COMPANY_INFO.address.suburb} ${COMPANY_INFO.address.state}` },
          ] as { value: Fulfilment; title: string; note: string }[]).map(opt => {
            const checked = fulfilment === opt.value;
            return (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 transition-colors ${
                  checked ? 'border-yellow-500 bg-yellow-50' : 'border-gray-300 bg-white hover:border-yellow-400'
                }`}
              >
                <input
                  type="radio"
                  name="fulfilment"
                  value={opt.value}
                  checked={checked}
                  onChange={() => onFulfilmentChange?.(opt.value)}
                  className="mt-1 h-4 w-4 accent-yellow-500"
                />
                <span>
                  <span className="block font-semibold text-gray-900">{opt.title}</span>
                  <span className="block text-sm text-gray-600">{opt.note}</span>
                </span>
              </label>
            );
          })}
        </div>
        {isPickup && (
          <div className="mt-3 rounded-xl border border-yellow-300 bg-yellow-50 p-4 text-sm text-gray-800">
            <p className="font-semibold text-gray-900">Pick up from</p>
            <p>{COMPANY_INFO.name}</p>
            <p>{COMPANY_INFO.address.street}, {COMPANY_INFO.address.suburb} {COMPANY_INFO.address.state} {COMPANY_INFO.address.postcode}</p>
            <p className="mt-2 font-semibold text-gray-900">Opening hours</p>
            {COMPANY_INFO.pickup.hours.map(h => (
              <p key={h.days}>{h.days}: {h.time}</p>
            ))}
            <p className="mt-2">Pay online now. We&apos;ll email you when your order is ready, so please wait for that email before you come in. Bring your order number or confirmation email.</p>
          </div>
        )}
      </fieldset>

      <p className="text-sm text-red-600 mb-4">Fields marked with * are required</p>
      
      <div className="space-y-4">
        {/* Name */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            Name <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            value={shippingDetails.name}
            onChange={(e) => handleFieldChange('name', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                tryActivateDeveloperMode(shippingDetails.name);
              }
            }}
            onBlur={() => handleFieldBlur('name')}
            className={`w-full px-3 py-2 border-2 rounded-lg ${
              formSubmitAttempted && errors.name 
                ? 'border-red-500' 
                : 'border-gray-300'
            }`}
          />
          {formSubmitAttempted && errors.name && (
            <p className="text-red-600 text-sm mt-1">{errors.name}</p>
          )}
        </div>

        {/* Company Name (Optional) */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            Company Name <span className="text-gray-500">(Optional)</span>
          </label>
          <input
            type="text"
            value={shippingDetails.companyName}
            onChange={(e) => handleFieldChange('companyName', e.target.value)}
            className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg"
          />
        </div>

        {/* Delivery address (not needed for store pickup) */}
        {!isPickup && (
        <>
        {/* Address */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            Address <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            value={shippingDetails.address}
            onChange={(e) => handleFieldChange('address', e.target.value)}
            onBlur={() => handleFieldBlur('address')}
            className={`w-full px-3 py-2 border-2 rounded-lg ${
              formSubmitAttempted && errors.address 
                ? 'border-red-500' 
                : 'border-gray-300'
            }`}
          />
          {formSubmitAttempted && errors.address && (
            <p className="text-red-600 text-sm mt-1">{errors.address}</p>
          )}
        </div>

        {/* Suburb */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            Suburb <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            value={shippingDetails.suburb}
            onChange={(e) => handleFieldChange('suburb', e.target.value)}
            onBlur={() => handleFieldBlur('suburb')}
            className={`w-full px-3 py-2 border-2 rounded-lg ${
              formSubmitAttempted && errors.suburb 
                ? 'border-red-500' 
                : 'border-gray-300'
            }`}
          />
          {formSubmitAttempted && errors.suburb && (
            <p className="text-red-600 text-sm mt-1">{errors.suburb}</p>
          )}
        </div>

        {/* State */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            State <span className="text-red-600">*</span>
          </label>
          <select
            value={shippingDetails.state}
            onChange={(e) => handleFieldChange('state', e.target.value)}
            onBlur={() => handleFieldBlur('state')}
            className={`w-full px-3 py-2 border-2 rounded-lg ${
              formSubmitAttempted && errors.state 
                ? 'border-red-500' 
                : 'border-gray-300'
            }`}
          >
            {STATES.map(state => (
              <option key={state} value={state}>{state}</option>
            ))}
          </select>
          {formSubmitAttempted && errors.state && (
            <p className="text-red-600 text-sm mt-1">{errors.state}</p>
          )}
        </div>

        {/* Postcode */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            Postcode <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={shippingDetails.postcode}
            onChange={(e) => handleFieldChange('postcode', e.target.value)}
            onBlur={() => handleFieldBlur('postcode')}
            className={`w-full px-3 py-2 border-2 rounded-lg ${
              formSubmitAttempted && errors.postcode 
                ? 'border-red-500' 
                : 'border-gray-300'
            }`}
          />
          {formSubmitAttempted && errors.postcode && (
            <p className="text-red-600 text-sm mt-1">{errors.postcode}</p>
          )}
        </div>

        </>
        )}

        {/* Email */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            Email <span className="text-red-600">*</span>
          </label>
          <input
            type="email"
            inputMode="email"
            value={shippingDetails.email}
            onChange={(e) => handleFieldChange('email', e.target.value)}
            onBlur={() => handleFieldBlur('email')}
            className={`w-full px-3 py-2 border-2 rounded-lg ${
              formSubmitAttempted && errors.email 
                ? 'border-red-500' 
                : 'border-gray-300'
            }`}
          />
          {formSubmitAttempted && errors.email && (
            <p className="text-red-600 text-sm mt-1">{errors.email}</p>
          )}
        </div>

        {/* Contact Number */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            Contact Number <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={10}
            value={shippingDetails.contactNumber}
            onChange={(e) => handleFieldChange('contactNumber', e.target.value)}
            onBlur={() => handleFieldBlur('contactNumber')}
            className={`w-full px-3 py-2 border-2 rounded-lg ${
              formSubmitAttempted && errors.contactNumber 
                ? 'border-red-500' 
                : 'border-gray-300'
            }`}
          />
          {formSubmitAttempted && errors.contactNumber && (
            <p className="text-red-600 text-sm mt-1">{errors.contactNumber}</p>
          )}
        </div>

        {/* Continue Button */}
        <div className="flex justify-center">
          <button
            onClick={handleSubmit}
            className="mt-6 py-3 px-8 font-bold rounded-full transition-all duration-300"
            style={{
              background: "radial-gradient(ellipse at center, rgba(250, 204, 21, 0.9) 20%, rgba(250, 204, 21, 0.7) 60%, rgba(255, 215, 0, 0.8) 100%), rgba(250, 204, 21, 0.6)",
              border: "1px solid rgba(255, 215, 0, 0.9)",
              color: "#000",
              boxShadow: "0 10px 30px rgba(250, 204, 21, 0.6), inset 0 2px 0 rgba(255, 255, 255, 0.8), inset 0 3px 10px rgba(255, 255, 255, 0.4), inset 0 -1px 0 rgba(255, 215, 0, 0.4)",
              cursor: "pointer"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px) scale(1.02)";
              e.currentTarget.style.boxShadow = "0 15px 40px rgba(250, 204, 21, 0.7), inset 0 2px 0 rgba(255, 255, 255, 0.9), inset 0 3px 10px rgba(255, 255, 255, 0.5), inset 0 -1px 0 rgba(255, 215, 0, 0.5)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0px) scale(1)";
              e.currentTarget.style.boxShadow = "0 10px 30px rgba(250, 204, 21, 0.6), inset 0 2px 0 rgba(255, 255, 255, 0.8), inset 0 3px 10px rgba(255, 255, 255, 0.4), inset 0 -1px 0 rgba(255, 215, 0, 0.4)";
            }}
          >
            Continue to Payment
          </button>
        </div>
      </div>
    </div>
  );
}
