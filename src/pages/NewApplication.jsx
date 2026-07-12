import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SignatureCanvas from "react-signature-canvas";
import AssessmentPreviewCard from "../components/AssessmentPreviewCard";
import DashboardLayout from "../layouts/DashboardLayout";
import { useAppContext } from "../context/AppContext";
import { useConfirmation } from "../components/ConfirmModal";
import { safeValue } from "../utils/appUtils";
import {
  estimateAssessmentPreview,
  fileToDataUrl,
  formatCurrency,
  formatFileSize,
  getApplicationRequirementList,
  getRequirementUploadKey,
  getUploadedRequirements,
} from "../utils/permitUtils";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+()\-\s]{7,20}$/;

const createInitialFormData = (currentUser) => ({
  applicationTypes: [],
  transferTypes: [],
  amendments: [],
  modeOfPayment: "",
  dateOfApplication: new Date().toISOString().slice(0, 10),
  dtiSecCdaNo: "",
  kindOfOrganization: "",
  lin: "",
  taxIncentive: "",
  taxIncentiveEntity: "",

  taxpayerLastName: "",
  taxpayerFirstName: "",
  taxpayerMiddleName: "",

  businessName: "",
  tradeName: "",

  presidentLastName: "",
  presidentFirstName: "",
  presidentMiddleName: "",

  businessHouseNo: "",
  businessBuildingName: "",
  businessUnitNo: "",
  businessStreet: "",
  businessBarangay: "",
  businessSubdivision: "",
  businessCity: "San Juan",
  businessProvince: "La Union",
  businessCpNo: "",
  businessEmail: "",
  propertyIndexNo: "",
  businessArea: "",

  ownerHouseNo: "",
  ownerBuildingName: "",
  ownerUnitNo: "",
  ownerStreet: "",
  ownerBarangay: "",
  ownerSubdivision: "",
  ownerCity: "San Juan",
  ownerProvince: "La Union",
  ownerTelNo: "",
  ownerEmail: currentUser?.email || "",

  lessorLastName: "",
  lessorFirstName: "",
  lessorMiddleName: "",
  lessorHouseNo: "",
  lessorBuildingName: "",
  lessorUnitNo: "",
  lessorStreet: "",
  lessorBarangay: "",
  lessorSubdivision: "",
  lessorCity: "",
  lessorProvince: "",
  lessorTelNo: "",
  lessorEmail: "",

  totalEmployees: "",
  employeesInLGU: "",

  emergencyContactName: "",
  emergencyContactInfo: "",

  applicantSignature: "",
  applicantPrintedName: currentUser?.name || "",
  positionTitle: "Owner",
  oathAccepted: false,
  requirementUploads: {},
  assessmentPreview: null,
});

function createEmptyActivity() {
  return {
    code: "",
    lineOfBusiness: "",
    noOfUnits: "",
    capitalization: "",
    grossSales: "",
    essential: false,
  };
}

function validateApplication(formData, businessActivities) {
  const errors = {};

  if (!formData.applicationTypes.length) {
    errors.applicationTypes = "Select at least one application type.";
  }

  if (
    formData.applicationTypes.includes("Transfer") &&
    !formData.transferTypes.length
  ) {
    errors.transferTypes = "Select at least one transfer type.";
  }

  if (!formData.modeOfPayment) {
    errors.modeOfPayment = "Choose the mode of payment.";
  }

  [
    ["dateOfApplication", "Date of application is required."],
    ["kindOfOrganization", "Kind of organization is required."],
    ["taxpayerLastName", "Taxpayer last name is required."],
    ["taxpayerFirstName", "Taxpayer first name is required."],
    ["businessName", "Business name is required."],
    ["businessStreet", "Business street is required."],
    ["businessBarangay", "Business barangay is required."],
    ["businessCity", "Business city is required."],
    ["businessProvince", "Business province is required."],
    ["businessCpNo", "Business contact number is required."],
    ["businessEmail", "Business email is required."],
    ["ownerStreet", "Owner street is required."],
    ["ownerBarangay", "Owner barangay is required."],
    ["ownerCity", "Owner city is required."],
    ["ownerProvince", "Owner province is required."],
    ["ownerEmail", "Owner email is required."],
    ["emergencyContactName", "Emergency contact name is required."],
    ["emergencyContactInfo", "Emergency contact information is required."],
    ["applicantPrintedName", "Printed name is required."],
    ["positionTitle", "Position title is required."],
  ].forEach(([field, message]) => {
    if (!String(formData[field] || "").trim()) {
      errors[field] = message;
    }
  });

  if (!formData.applicantSignature) {
    errors.applicantSignature = "Please draw your signature.";
  }

  if (formData.businessEmail && !EMAIL_REGEX.test(formData.businessEmail)) {
    errors.businessEmail = "Enter a valid business email address.";
  }

  if (formData.ownerEmail && !EMAIL_REGEX.test(formData.ownerEmail)) {
    errors.ownerEmail = "Enter a valid owner email address.";
  }

  if (
    formData.lessorEmail &&
    formData.lessorEmail.trim() &&
    !EMAIL_REGEX.test(formData.lessorEmail)
  ) {
    errors.lessorEmail = "Enter a valid lessor email address.";
  }

  if (formData.businessCpNo && !PHONE_REGEX.test(formData.businessCpNo)) {
    errors.businessCpNo = "Use digits, spaces, or symbols like + - ( ).";
  }

  if (
    formData.ownerTelNo &&
    formData.ownerTelNo.trim() &&
    !PHONE_REGEX.test(formData.ownerTelNo)
  ) {
    errors.ownerTelNo = "Use digits, spaces, or symbols like + - ( ).";
  }

  if (!formData.oathAccepted) {
    errors.oathAccepted =
      "You must accept the oath of undertaking before submitting.";
  }

  const validActivities = businessActivities.filter((activity) =>
    Object.values(activity).some((value) => {
      if (typeof value === "boolean") return value;
      return String(value ?? "").trim() !== "";
    })
  );

  if (!validActivities.length) {
    errors.businessActivities = "Add at least one business activity.";
  }

  validActivities.forEach((activity, index) => {
    if (!String(activity.lineOfBusiness || "").trim()) {
      errors[`activity-${index}-lineOfBusiness`] =
        "Line of business is required.";
    }
    if (!String(activity.code || "").trim()) {
      errors[`activity-${index}-code`] =
        "Business activity code is required.";
    }
  });

  return errors;
}

export default function NewApplication() {
  const { createApplication, content, currentUser } = useAppContext();
  const { requestConfirmation, confirmationDialog } = useConfirmation();

  const signaturePadRef = useRef(null);
  const signatureContainerRef = useRef(null);
  const applicationDetailsRef = useRef(null);
  const requirementUploadInputRefs = useRef({});

  const [formData, setFormData] = useState(() =>
    createInitialFormData(currentUser)
  );
  const [businessActivities, setBusinessActivities] = useState([
    createEmptyActivity(),
  ]);
  const [errors, setErrors] = useState({});
  const [queueInfo, setQueueInfo] = useState(null);
  const [submitMessage, setSubmitMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [allowAccountPrefill, setAllowAccountPrefill] = useState(true);

  useEffect(() => {
    if (!allowAccountPrefill) {
      return;
    }

    setFormData((previous) => ({
      ...previous,
      ownerEmail: previous.ownerEmail || currentUser?.email || "",
      applicantPrintedName:
        previous.applicantPrintedName || currentUser?.name || "",
    }));
  }, [allowAccountPrefill, currentUser]);

  const resizeSignatureCanvas = () => {
    const signaturePad = signaturePadRef.current;
    const container = signatureContainerRef.current;

    if (!signaturePad || !container) return;

    const canvas = signaturePad.getCanvas();
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const width = container.offsetWidth;
    const height = 220;

    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const context = canvas.getContext("2d");
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.scale(ratio, ratio);

    signaturePad.clear();
  };

  useEffect(() => {
    resizeSignatureCanvas();

    window.addEventListener("resize", resizeSignatureCanvas);
    return () => {
      window.removeEventListener("resize", resizeSignatureCanvas);
    };
  }, []);

  const isNew = formData.applicationTypes.includes("New");
  const isRenewal = formData.applicationTypes.includes("Renewal");
  const isTransfer = formData.applicationTypes.includes("Transfer");

  const requirementChecklist = useMemo(
    () => getApplicationRequirementList(content, formData),
    [content, formData]
  );

  const assessmentPreview = useMemo(
    () => estimateAssessmentPreview(content, formData, businessActivities),
    [businessActivities, content, formData]
  );

  const uploadedRequirementCount = getUploadedRequirements(formData.requirementUploads || {}).length;

  const setRequirementUploadInputRef = (uploadKey, node) => {
    if (node) {
      requirementUploadInputRefs.current[uploadKey] = node;
      return;
    }

    delete requirementUploadInputRefs.current[uploadKey];
  };

  const openRequirementUploadPicker = (uploadKey) => {
    requirementUploadInputRefs.current[uploadKey]?.click();
  };

  const handleOpenUploadDocuments = () => {
    if (!requirementChecklist.length) {
      setErrors((previous) => ({
        ...previous,
        requirementUploads: 'Select an application type in Section 1 first so the correct PDF upload slots appear here.',
      }));
      applicationDetailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    let targetKey = null;

    requirementChecklist.forEach((item, index) => {
      if (targetKey) {
        return;
      }

      const uploadKey = getRequirementUploadKey(item.title, index);
      if (!formData.requirementUploads?.[uploadKey]) {
        targetKey = uploadKey;
      }
    });

    if (!targetKey) {
      targetKey = getRequirementUploadKey(requirementChecklist[0].title, 0);
    }

    openRequirementUploadPicker(targetKey);
  };

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
    setErrors((previous) => ({ ...previous, [name]: "" }));
  };

  const handleCheckboxGroup = (groupName, value) => {
    setFormData((previous) => {
      const currentValues = previous[groupName];
      const isSingleChoice =
        groupName === "applicationTypes" || groupName === "amendments";

      const nextValues = isSingleChoice
        ? [value]
        : currentValues.includes(value)
        ? currentValues.filter((item) => item !== value)
        : [...currentValues, value];

      return {
        ...previous,
        [groupName]: nextValues,
        ...(groupName === "applicationTypes"
          ? {
              transferTypes: nextValues.includes("Transfer")
                ? previous.transferTypes
                : [],
              requirementUploads: {},
            }
          : {}),
      };
    });

    setErrors((previous) => ({
      ...previous,
      [groupName]: "",
      ...(groupName === "applicationTypes" ? { requirementUploads: "" } : {}),
    }));
  };

  const handleBusinessActivityChange = (index, event) => {
    const { name, value, type, checked } = event.target;

    setBusinessActivities((previous) => {
      const updated = [...previous];
      updated[index] = {
        ...updated[index],
        [name]: type === "checkbox" ? checked : value,
      };
      return updated;
    });

    setErrors((previous) => ({
      ...previous,
      [`activity-${index}-${name}`]: "",
      businessActivities: "",
    }));
  };

  const addBusinessActivityRow = () => {
    setBusinessActivities((previous) => [...previous, createEmptyActivity()]);
  };

  const removeBusinessActivityRow = async (index) => {
    if (businessActivities.length === 1) return;

    const confirmed = await requestConfirmation({
      title: "Remove this business activity?",
      message: "This activity row will be removed from the application form.",
      confirmLabel: "Yes, Remove",
      cancelLabel: "No",
      variant: "danger",
    });

    if (!confirmed) {
      return;
    }

    setBusinessActivities((previous) =>
      previous.filter((_, itemIndex) => itemIndex !== index)
    );
  };

  const saveSignature = () => {
    if (!signaturePadRef.current || signaturePadRef.current.isEmpty()) {
      setFormData((previous) => ({
        ...previous,
        applicantSignature: "",
      }));
      return;
    }

    const dataUrl = signaturePadRef.current.toDataURL("image/png");
    setFormData((previous) => ({
      ...previous,
      applicantSignature: dataUrl,
    }));
    setErrors((previous) => ({ ...previous, applicantSignature: "" }));
  };

  const clearSignature = async () => {
    const confirmed = await requestConfirmation({
      title: "Clear the signature?",
      message: "The saved signature on this application form will be removed.",
      confirmLabel: "Yes, Clear",
      cancelLabel: "No",
      variant: "danger",
    });

    if (!confirmed) {
      return;
    }

    if (signaturePadRef.current) {
      signaturePadRef.current.clear();
    }
    setFormData((previous) => ({
      ...previous,
      applicantSignature: "",
    }));
  };

  const handleRequirementFileChange = async (item, index, event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setErrors((previous) => ({
        ...previous,
        requirementUploads: "Upload PDF files only for the requirement slots.",
      }));
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrors((previous) => ({
        ...previous,
        requirementUploads: "Each PDF file stays within the 10 MB size limit.",
      }));
      event.target.value = "";
      return;
    }

    try {
      const dataUrl = await fileToDataUrl(file);
      const uploadKey = getRequirementUploadKey(item.title, index);

      setFormData((previous) => ({
        ...previous,
        requirementUploads: {
          ...(previous.requirementUploads || {}),
          [uploadKey]: {
            label: item.title,
            name: file.name,
            size: file.size,
            type: file.type || "application/pdf",
            dataUrl,
            uploadedAt: new Date().toISOString(),
          },
        },
      }));
      setErrors((previous) => ({ ...previous, requirementUploads: "" }));
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        requirementUploads:
          error instanceof Error ? error.message : "The selected PDF does not upload correctly.",
      }));
    } finally {
      event.target.value = "";
    }
  };

  const handleRemoveRequirementFile = async (item, index) => {
    const confirmed = await requestConfirmation({
      title: "Remove this uploaded PDF?",
      message: "The selected requirement file will be removed from the form.",
      confirmLabel: "Yes, Remove",
      cancelLabel: "No",
      variant: "danger",
    });

    if (!confirmed) {
      return;
    }

    const uploadKey = getRequirementUploadKey(item.title, index);
    setFormData((previous) => {
      const nextUploads = { ...(previous.requirementUploads || {}) };
      delete nextUploads[uploadKey];
      return {
        ...previous,
        requirementUploads: nextUploads,
      };
    });
  };

  const resetApplicationForm = (blankAll = false) => {
    setFormData(createInitialFormData(blankAll ? null : currentUser));
    setBusinessActivities([createEmptyActivity()]);
    setErrors({});

    if (signaturePadRef.current) {
      signaturePadRef.current.clear();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validateApplication(formData, businessActivities);
    setErrors(validationErrors);
    setSubmitMessage("");

    if (Object.keys(validationErrors).length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const confirmed = await requestConfirmation({
      title: "Submit this application?",
      message: "The application will be sent to the staff processing board for review.",
      confirmLabel: "Yes, Submit",
      cancelLabel: "No",
      variant: "primary",
    });

    if (!confirmed) {
      return;
    }

    setIsSubmitting(true);

    try {
      const application = await createApplication({
        formData: {
          ...formData,
          assessmentPreview,
        },
        businessActivities,
      });
      setQueueInfo(application);
      setAllowAccountPrefill(false);
      resetApplicationForm(true);
      setSubmitMessage(
        "The application enters the queue successfully. The form resets to help avoid duplicate submissions."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setSubmitMessage(
        error instanceof Error
          ? error.message
          : "Unable to submit the application."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      role="owner"
      title="Business Permit Application"
      subtitle="Complete the digital form and submit it to the shared permit workflow so staff and admin can immediately review it."
    >
      {submitMessage ? (
        <div
          className={`alert ${
            submitMessage.includes("successfully") ? "success" : "error"
          }`}
        >
          {submitMessage}
        </div>
      ) : null}

      {queueInfo ? (
        <div className="section-card">
          <h3 className="section-title">Latest Submission</h3>
          <div className="grid-2">
            <div className="detail-item">
              <span>Queue Number</span>
              <strong>{queueInfo.queueNumber}</strong>
            </div>
            <div className="detail-item">
              <span>Status</span>
              <strong>{queueInfo.status}</strong>
            </div>
            <div className="detail-item">
              <span>Assigned Schedule</span>
              <strong>
                {safeValue(queueInfo.scheduleDate)} ·{" "}
                {safeValue(queueInfo.timeSlot)}
              </strong>
            </div>
            <div className="detail-item">
              <span>Uploaded PDF Count</span>
              <strong>
                {getUploadedRequirements(queueInfo.formData?.requirementUploads || {}).length}
              </strong>
            </div>
            <div className="detail-item">
              <span>Estimated Assessment</span>
              <strong>
                {formatCurrency(
                  queueInfo.formData?.assessmentPreview?.estimatedTotal ||
                    assessmentPreview.estimatedTotal
                )}
              </strong>
            </div>
            <div className="detail-item">
              <span>Next Step</span>
              <strong>
                Staff can now review this record on the processing dashboard.
              </strong>
            </div>
          </div>
          <div className="action-row compact">
            <Link className="secondary-btn" to="/owner/reports">
              View My Records
            </Link>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit}>
        <div className="section-card" ref={applicationDetailsRef}>
          <h3 className="section-title">1. Application Details</h3>

          <label className="field-label required">Application Type</label>
          <div className="option-group">
            {["New", "Renewal", "Additional", "Transfer"].map((type) => (
              <label className="option-item" key={type}>
                <input
                  type="radio"
                  name="applicationType"
                  value={type}
                  checked={formData.applicationTypes.includes(type)}
                  onChange={() => handleCheckboxGroup("applicationTypes", type)}
                />
                {type}
              </label>
            ))}
          </div>
          <FieldError message={errors.applicationTypes} />

          {isTransfer ? (
            <>
              <label className="field-label required">Transfer Type</label>
              <div className="option-group">
                {["Ownership", "Location"].map((type) => (
                  <label className="option-item" key={type}>
                    <input
                      type="checkbox"
                      checked={formData.transferTypes.includes(type)}
                      onChange={() => handleCheckboxGroup("transferTypes", type)}
                    />
                    {type}
                  </label>
                ))}
              </div>
              <FieldError message={errors.transferTypes} />
            </>
          ) : null}

          <label className="field-label">Amendment</label>
          <div className="stacked-options">
            {[
              "From Single to Partnership",
              "From Single to Corporation",
              "From Partnership to Single",
              "From Partnership to Corporation",
              "From Corporation to Single",
              "From Corporation to Partnership",
            ].map((item) => (
              <label className="option-item" key={item}>
                <input
                  type="radio"
                  name="amendment"
                  value={item}
                  checked={formData.amendments.includes(item)}
                  onChange={() => handleCheckboxGroup("amendments", item)}
                />
                {item}
              </label>
            ))}
          </div>

          <label className="field-label required">Mode of Payment</label>
          <div className="option-group">
            {["Annually", "Bi-Annually", "Quarterly"].map((mode) => (
              <label className="option-item" key={mode}>
                <input
                  type="radio"
                  name="modeOfPayment"
                  value={mode}
                  checked={formData.modeOfPayment === mode}
                  onChange={handleInputChange}
                />
                {mode}
              </label>
            ))}
          </div>
          <FieldError message={errors.modeOfPayment} />

          <div className="grid-2">
            <InputField
              label="Date of Application"
              name="dateOfApplication"
              value={formData.dateOfApplication}
              onChange={handleInputChange}
              type="date"
              error={errors.dateOfApplication}
              required
            />
            <InputField
              label="DTI / SEC / CDA Registration No."
              name="dtiSecCdaNo"
              value={formData.dtiSecCdaNo}
              onChange={handleInputChange}
            />
          </div>

          <div className="grid-3">
            <InputField
              label="Kind of Organization"
              name="kindOfOrganization"
              value={formData.kindOfOrganization}
              onChange={handleInputChange}
              error={errors.kindOfOrganization}
              required
            />
            <InputField
              label="LIN"
              name="lin"
              value={formData.lin}
              onChange={handleInputChange}
            />
            <div>
              <label className="field-label">
                Tax Incentive from Government Entity
              </label>
              <div className="option-group">
                {["Yes", "No"].map((value) => (
                  <label className="option-item" key={value}>
                    <input
                      type="radio"
                      name="taxIncentive"
                      value={value}
                      checked={formData.taxIncentive === value}
                      onChange={handleInputChange}
                    />
                    {value}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {formData.taxIncentive === "Yes" ? (
            <InputField
              label="Please specify the entity"
              name="taxIncentiveEntity"
              value={formData.taxIncentiveEntity}
              onChange={handleInputChange}
            />
          ) : null}
        </div>

        <div className="section-card">
          <h3 className="section-title">2. Taxpayer Information</h3>
          <div className="grid-3">
            <InputField
              label="Taxpayer Last Name"
              name="taxpayerLastName"
              value={formData.taxpayerLastName}
              onChange={handleInputChange}
              error={errors.taxpayerLastName}
              required
            />
            <InputField
              label="Taxpayer First Name"
              name="taxpayerFirstName"
              value={formData.taxpayerFirstName}
              onChange={handleInputChange}
              error={errors.taxpayerFirstName}
              required
            />
            <InputField
              label="Taxpayer Middle Name"
              name="taxpayerMiddleName"
              value={formData.taxpayerMiddleName}
              onChange={handleInputChange}
            />
          </div>

          <div className="grid-2">
            <InputField
              label="Business Name"
              name="businessName"
              value={formData.businessName}
              onChange={handleInputChange}
              error={errors.businessName}
              required
            />
            <InputField
              label="Trade Name / Franchise"
              name="tradeName"
              value={formData.tradeName}
              onChange={handleInputChange}
            />
          </div>

          <h4 className="subsection-title">
            President / Treasurer of Corporation
          </h4>
          <div className="grid-3">
            <InputField
              label="Last Name"
              name="presidentLastName"
              value={formData.presidentLastName}
              onChange={handleInputChange}
            />
            <InputField
              label="First Name"
              name="presidentFirstName"
              value={formData.presidentFirstName}
              onChange={handleInputChange}
            />
            <InputField
              label="Middle Name"
              name="presidentMiddleName"
              value={formData.presidentMiddleName}
              onChange={handleInputChange}
            />
          </div>
        </div>

        <AddressSection
          title="3. Business Address"
          prefix="business"
          data={formData}
          onChange={handleInputChange}
          errors={errors}
          requiredFields={[
            "businessStreet",
            "businessBarangay",
            "businessCity",
            "businessProvince",
            "businessCpNo",
            "businessEmail",
          ]}
          extraFields={[
            { label: "CP No.", name: "businessCpNo", required: true },
            { label: "Email Address", name: "businessEmail", required: true },
            { label: "Property Index Number (PIN)", name: "propertyIndexNo" },
            { label: "Business Area (sq. m)", name: "businessArea" },
          ]}
        />

        <AddressSection
          title="4. Owner Address"
          prefix="owner"
          data={formData}
          onChange={handleInputChange}
          errors={errors}
          requiredFields={[
            "ownerStreet",
            "ownerBarangay",
            "ownerCity",
            "ownerProvince",
            "ownerEmail",
          ]}
          extraFields={[
            { label: "Tel. No.", name: "ownerTelNo" },
            { label: "Email Address", name: "ownerEmail", required: true },
          ]}
        />

        <div className="section-card">
          <h3 className="section-title">5. Lessor Information</h3>
          <div className="grid-3">
            <InputField
              label="Lessor Last Name"
              name="lessorLastName"
              value={formData.lessorLastName}
              onChange={handleInputChange}
            />
            <InputField
              label="Lessor First Name"
              name="lessorFirstName"
              value={formData.lessorFirstName}
              onChange={handleInputChange}
            />
            <InputField
              label="Lessor Middle Name"
              name="lessorMiddleName"
              value={formData.lessorMiddleName}
              onChange={handleInputChange}
            />
          </div>

          <div className="grid-3">
            <InputField
              label="House No. / Bldg. No."
              name="lessorHouseNo"
              value={formData.lessorHouseNo}
              onChange={handleInputChange}
            />
            <InputField
              label="Building Name"
              name="lessorBuildingName"
              value={formData.lessorBuildingName}
              onChange={handleInputChange}
            />
            <InputField
              label="Unit No."
              name="lessorUnitNo"
              value={formData.lessorUnitNo}
              onChange={handleInputChange}
            />
            <InputField
              label="Street"
              name="lessorStreet"
              value={formData.lessorStreet}
              onChange={handleInputChange}
            />
            <InputField
              label="Barangay"
              name="lessorBarangay"
              value={formData.lessorBarangay}
              onChange={handleInputChange}
            />
            <InputField
              label="Subdivision"
              name="lessorSubdivision"
              value={formData.lessorSubdivision}
              onChange={handleInputChange}
            />
            <InputField
              label="City / Municipality"
              name="lessorCity"
              value={formData.lessorCity}
              onChange={handleInputChange}
            />
            <InputField
              label="Province"
              name="lessorProvince"
              value={formData.lessorProvince}
              onChange={handleInputChange}
            />
            <InputField
              label="Tel. No."
              name="lessorTelNo"
              value={formData.lessorTelNo}
              onChange={handleInputChange}
            />
            <InputField
              label="Email Address"
              name="lessorEmail"
              value={formData.lessorEmail}
              onChange={handleInputChange}
              error={errors.lessorEmail}
            />
          </div>
        </div>

        <div className="section-card">
          <h3 className="section-title">6. Employment Information</h3>
          <div className="grid-2">
            <InputField
              label="Total No. of Employees in Establishment"
              name="totalEmployees"
              value={formData.totalEmployees}
              onChange={handleInputChange}
              type="number"
            />
            <InputField
              label="No. of Employees Residing in LGU"
              name="employeesInLGU"
              value={formData.employeesInLGU}
              onChange={handleInputChange}
              type="number"
            />
          </div>
        </div>

        <div className="section-card">
          <h3 className="section-title">7. Emergency Contact</h3>
          <div className="grid-2">
            <InputField
              label="Name of Contact Person"
              name="emergencyContactName"
              value={formData.emergencyContactName}
              onChange={handleInputChange}
              error={errors.emergencyContactName}
              required
            />
            <InputField
              label="Tel. No. / Mobile Phone No. / Email Address"
              name="emergencyContactInfo"
              value={formData.emergencyContactInfo}
              onChange={handleInputChange}
              error={errors.emergencyContactInfo}
              required
            />
          </div>
        </div>

        <div className="section-card">
          <h3 className="section-title">8. Business Activity</h3>
          <FieldError message={errors.businessActivities} />

          {businessActivities.map((activity, index) => (
            <div className="detail-item top-gap" key={`activity-${index}`}>
              <h4 className="subsection-title">Activity #{index + 1}</h4>

              <div className="grid-3">
                <InputField
                  label="Code"
                  name="code"
                  value={activity.code}
                  onChange={(event) =>
                    handleBusinessActivityChange(index, event)
                  }
                  error={errors[`activity-${index}-code`]}
                  required
                />
                <InputField
                  label="Line of Business"
                  name="lineOfBusiness"
                  value={activity.lineOfBusiness}
                  onChange={(event) =>
                    handleBusinessActivityChange(index, event)
                  }
                  error={errors[`activity-${index}-lineOfBusiness`]}
                  required
                />
                <InputField
                  label="No. of Units"
                  name="noOfUnits"
                  value={activity.noOfUnits}
                  onChange={(event) =>
                    handleBusinessActivityChange(index, event)
                  }
                  type="number"
                />

                {isNew ? (
                  <InputField
                    label="Capitalization (for new business)"
                    name="capitalization"
                    value={activity.capitalization}
                    onChange={(event) =>
                      handleBusinessActivityChange(index, event)
                    }
                    type="number"
                  />
                ) : null}

                {isRenewal ? (
                  <InputField
                    label="Gross Sales / Receipts (for renewal)"
                    name="grossSales"
                    value={activity.grossSales}
                    onChange={(event) =>
                      handleBusinessActivityChange(index, event)
                    }
                    type="number"
                  />
                ) : null}
              </div>

              <label className="option-item top-gap">
                <input
                  type="checkbox"
                  name="essential"
                  checked={activity.essential}
                  onChange={(event) =>
                    handleBusinessActivityChange(index, event)
                  }
                />
                Essential Business
              </label>

              <div className="action-row compact">
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => removeBusinessActivityRow(index)}
                >
                  Remove Row
                </button>
              </div>
            </div>
          ))}

          <div className="action-row compact">
            <button
              type="button"
              className="secondary-btn"
              onClick={addBusinessActivityRow}
            >
              + Add Business Activity
            </button>
          </div>
        </div>

        <div className="section-card">
          <h3 className="section-title">9. Estimated Assessment Preview</h3>
          <p className="section-description">
            The system computes a provisional guide amount from the information entered in the form while staff still validates the final municipal assessment.
          </p>
          <AssessmentPreviewCard preview={assessmentPreview} />
        </div>

        <div className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">10. PDF Requirement Uploads</h3>
              <p className="section-description">
                Upload one PDF copy for each applicable requirement based on the selected application type.
              </p>
            </div>
            <button
              type="button"
              className="secondary-btn"
              onClick={handleOpenUploadDocuments}
            >
              Upload Documents from my Computer, PC, or Phone
            </button>
          </div>

          <FieldError message={errors.requirementUploads} />

          <div className="report-summary-pills" style={{ marginBottom: "16px" }}>
            <span className="report-pill">Requirement Slots: {requirementChecklist.length}</span>
            <span className="report-pill">PDF Selected: {uploadedRequirementCount}</span>
          </div>

          {!requirementChecklist.length ? (
            <div className="detail-item compact">
              <span>Requirement List</span>
              <strong>Select an application type in Section 1 first, then tap “Upload Documents from my Computer, PC, or Phone.”</strong>
            </div>
          ) : (
            <div className="requirement-upload-grid">
              {requirementChecklist.map((item, index) => {
                const uploadKey = getRequirementUploadKey(item.title, index);
                const uploadedFile = formData.requirementUploads?.[uploadKey];

                return (
                  <article key={item.key} className="requirement-upload-card">
                    <h4>{item.title}</h4>
                    <p className="table-subtext">
                      The applicant uploads a PDF copy for this requirement when applicable.
                    </p>

                    <div className="action-row compact requirement-upload-actions">
                      <input
                        ref={(node) => setRequirementUploadInputRef(uploadKey, node)}
                        className="hidden-file-input"
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(event) => handleRequirementFileChange(item, index, event)}
                      />

                      <button
                        type="button"
                        className="primary-btn upload-picker-btn"
                        onClick={() => openRequirementUploadPicker(uploadKey)}
                      >
                        {uploadedFile ? 'Replace PDF from device' : 'Upload PDF from device'}
                      </button>

                      {uploadedFile ? (
                        <button
                          type="button"
                          className="danger-btn"
                          onClick={() => handleRemoveRequirementFile(item, index)}
                        >
                          Remove PDF
                        </button>
                      ) : null}
                    </div>

                    <div className="table-subtext" style={{ marginBottom: "12px" }}>
                      Tap the upload button to choose one PDF file from your computer, PC, or phone. The system accepts PDF files only, with a maximum size of 10 MB per requirement.
                    </div>

                    {uploadedFile ? (
                      <div className="uploaded-file-row">
                        <div>
                          <strong>{uploadedFile.name}</strong>
                          <div className="table-subtext">{formatFileSize(uploadedFile.size)}</div>
                        </div>
                        <div className="action-row compact">
                          <a
                            className="secondary-btn"
                            href={uploadedFile.dataUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open PDF
                          </a>
                          <a className="primary-btn" href={uploadedFile.dataUrl} download={uploadedFile.name}>
                            Download PDF
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="table-subtext">No PDF is uploaded yet for this requirement.</div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="section-card">
          <h3 className="section-title">11. Oath of Undertaking</h3>
          <p className="section-description">
            I undertake to comply with the regulatory requirements and other
            deficiencies within 30 days from the release of the business permit.
          </p>

          <label className="option-item">
            <input
              type="checkbox"
              name="oathAccepted"
              checked={formData.oathAccepted}
              onChange={handleInputChange}
            />
            I agree and accept the oath of undertaking
          </label>
          <FieldError message={errors.oathAccepted} />

          <div className="top-gap">
            <label className="field-label required">Draw Signature</label>

            <div className="signature-pad-wrap" ref={signatureContainerRef}>
              <SignatureCanvas
                ref={signaturePadRef}
                penColor="#0f172a"
                minWidth={1.5}
                maxWidth={2.5}
                onEnd={saveSignature}
                canvasProps={{
                  className: "signature-canvas",
                }}
              />
            </div>

            <div className="action-row compact">
              <button
                type="button"
                className="secondary-btn"
                onClick={clearSignature}
              >
                Clear Signature
              </button>
            </div>

            <FieldError message={errors.applicantSignature} />

            {formData.applicantSignature ? (
              <div className="signature-preview top-gap">
                <span className="field-label">Saved Signature Preview</span>
                <img
                  src={formData.applicantSignature}
                  alt="Applicant signature preview"
                />
              </div>
            ) : null}
          </div>

          <div className="grid-2 top-gap">
            <InputField
              label="Printed Name"
              name="applicantPrintedName"
              value={formData.applicantPrintedName}
              onChange={handleInputChange}
              error={errors.applicantPrintedName}
              required
            />
            <InputField
              label="Position / Title"
              name="positionTitle"
              value={formData.positionTitle}
              onChange={handleInputChange}
              error={errors.positionTitle}
              required
            />
          </div>

          <p className="helper-text">
            For corporations, only the responsible person should sign the form.
            If an authorized representative signs, an authorization letter must
            be provided.
          </p>
        </div>

        <div className="action-row">
          <button type="submit" className="success-btn" disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : "Submit Application"}
          </button>
        </div>
      </form>
      {confirmationDialog}
    </DashboardLayout>
  );
}

function InputField({
  label,
  name,
  value,
  onChange,
  type = "text",
  error,
  required = false,
}) {
  return (
    <div>
      <label className={`field-label ${required ? "required" : ""}`}>
        {label}
      </label>
      <input
        className={error ? "input-error" : ""}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
      />
      <FieldError message={error} />
    </div>
  );
}

function AddressSection({
  title,
  prefix,
  data,
  onChange,
  errors,
  requiredFields = [],
  extraFields = [],
}) {
  const fields = [
    ["House No. / Bldg. No.", `${prefix}HouseNo`],
    ["Building Name", `${prefix}BuildingName`],
    ["Unit No.", `${prefix}UnitNo`],
    ["Street", `${prefix}Street`],
    ["Barangay", `${prefix}Barangay`],
    ["Subdivision", `${prefix}Subdivision`],
    ["City / Municipality", `${prefix}City`],
    ["Province", `${prefix}Province`],
  ];

  return (
    <div className="section-card">
      <h3 className="section-title">{title}</h3>
      <div className="grid-3">
        {fields.map(([fieldLabel, fieldName]) => (
          <InputField
            key={fieldName}
            label={fieldLabel}
            name={fieldName}
            value={data[fieldName]}
            onChange={onChange}
            error={errors[fieldName]}
            required={requiredFields.includes(fieldName)}
          />
        ))}

        {extraFields.map((field) => (
          <InputField
            key={field.name}
            label={field.label}
            name={field.name}
            value={data[field.name]}
            onChange={onChange}
            error={errors[field.name]}
            required={field.required}
          />
        ))}
      </div>
    </div>
  );
}

function FieldError({ message }) {
  if (!message) return null;
  return <div className="field-error">{message}</div>;
}