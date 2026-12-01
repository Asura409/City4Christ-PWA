import React from "react";
import PhoneInput, { getCountryCallingCode } from "react-phone-number-input";
import "./member-detail-fields.css";

const OCCUPATIONS = ["Student", "Teacher", "Healthcare worker", "Engineer", "Self-employed", "Unemployed", "Retired"];
const OTHER = "other";
const GENDER_OPTIONS = [["male", "Male"], ["female", "Female"]];
const RELATIONSHIP_OPTIONS = [["single", "Single"], ["married", "Married"], ["in_a_relationship", "In a relationship"]];

export function occupationFields(occupation = "") {
  if (!occupation || OCCUPATIONS.includes(occupation)) return { occupation, customOccupation: "" };
  return { occupation: OTHER, customOccupation: occupation };
}

export function occupationValue({ occupation, customOccupation }) {
  return occupation === OTHER ? customOccupation.trim() : occupation;
}

export function genderAtBirthLabel(value) {
  return GENDER_OPTIONS.find(([key]) => key === value)?.[1];
}

function PhoneCountrySelect({ value, onChange, onFocus, onBlur, options, disabled }) {
  return (
    <select aria-label="Phone country or region" value={value ?? ""} disabled={disabled}
      onChange={(event) => onChange(event.target.value || undefined)} onFocus={onFocus} onBlur={onBlur}>
      {options.map(({ value: country, label }) => (
        <option key={country ?? "international"} value={country ?? ""}>
          {country ? `${label} (+${getCountryCallingCode(country)})` : "International"}
        </option>
      ))}
    </select>
  );
}

export function PhoneNumberField({ id, value, onChange, required, disabled }) {
  return (
    <div className="auth-field">
      <label htmlFor={id}>Phone number</label>
      <PhoneInput id={id} className="signup-phone-input" name="tel" autoComplete="tel"
        countrySelectComponent={PhoneCountrySelect} value={value || undefined} initialValueFormat="national"
        onChange={(number) => onChange(number ?? "")}
        placeholder="Enter phone number" required={required} disabled={disabled} />
    </div>
  );
}

function MemberChoiceField({ id, label, placeholder, options, value, onChange, required, disabled }) {
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="member-detail-select" value={value}
        onChange={(event) => onChange(event.target.value)} required={required} disabled={disabled}>
        <option value="" disabled={required}>{placeholder}</option>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </div>
  );
}

export function OccupationField({ id, value, customValue, onChange, onCustomChange, required, disabled }) {
  return (
    <>
      <MemberChoiceField id={id} label="Occupation" placeholder="Select your occupation"
        options={[...OCCUPATIONS.map((option) => [option, option]), [OTHER, "Other"]]}
        value={value} onChange={onChange} required={required} disabled={disabled} />
      {value === OTHER && (
        <div className="auth-field">
          <label htmlFor={id + "-custom"}>Your occupation</label>
          <input id={id + "-custom"} type="text" value={customValue}
            onChange={(event) => onCustomChange(event.target.value)}
            placeholder="Enter your occupation" maxLength={100} required disabled={disabled} />
        </div>
      )}
    </>
  );
}

export function GenderAtBirthField(props) {
  return <MemberChoiceField {...props} label="Gender assigned at birth" placeholder="Select an option" options={GENDER_OPTIONS} />;
}

export function RelationshipStatusField(props) {
  return <MemberChoiceField {...props} label="Relationship status" placeholder="Select an option" options={RELATIONSHIP_OPTIONS} />;
}
