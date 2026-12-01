export const signupFields = {
  dateOfBirth: "1990-06-15",
  phoneNumber: "+2348031234567",
  occupation: "Student",
  genderAssignedAtBirth: "female",
  relationshipStatus: "single",
  signupAgreement: "2026-12-01",
};

export async function fillSignupDetails(scope, dateOfBirth = signupFields.dateOfBirth) {
  await scope.getByLabel("Date of birth", { exact: true }).fill(dateOfBirth);
  await scope.getByLabel("Phone number", { exact: true }).fill(signupFields.phoneNumber);
  await scope.getByLabel("Occupation", { exact: true }).selectOption(signupFields.occupation);
  await scope.getByLabel("Gender assigned at birth").selectOption(signupFields.genderAssignedAtBirth);
  await scope.getByLabel("Relationship status").selectOption(signupFields.relationshipStatus);
}
