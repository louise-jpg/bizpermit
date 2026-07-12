import { applyStatusUpdate, buildApplicationRecord, toIsoDate } from './applicationModel.js';
import { createUserAccount, sanitizeUser, sanitizeUsers } from './accountModel.js';
import { createDefaultContent, createDefaultSettings } from './systemContent.js';

export { sanitizeUser, sanitizeUsers };

export const SEED_USERS = [
  createUserAccount({
    name: 'Maria Santos',
    email: 'owner@gmail.com',
    password: 'Owner@123',
    role: 'owner',
    businessName: 'Santos General Merchandise',
    officeName: 'Business Owner Portal',
    recoveryAnswer: 'santos',
    createdBy: 'Seed Data',
    now: '2026-03-01T08:00:00.000Z',
  }),
  createUserAccount({
    name: 'Engr. Carla Reyes',
    email: 'staff@gmail.com',
    password: 'Staff@123',
    role: 'staff',
    officeName: 'Business Permit and Licensing Office',
    recoveryAnswer: 'reyes',
    createdBy: 'Seed Data',
    now: '2026-03-01T08:00:00.000Z',
  }),
  createUserAccount({
    name: 'System Administrator',
    email: 'admin@gmail.com',
    password: 'Admin@123',
    role: 'admin',
    officeName: 'Municipal ICT Administration',
    recoveryAnswer: 'administrator',
    createdBy: 'Seed Data',
    now: '2026-03-01T08:00:00.000Z',
  }),
];

function buildSeedApplications(users) {
  const owner = users.find((user) => user.role === 'owner');
  const staff = users.find((user) => user.role === 'staff');
  const applications = [];

  const payloads = [
    {
      now: '2026-03-09T08:30:00.000Z',
      payload: {
        formData: {
          applicationTypes: ['Renewal'],
          transferTypes: [],
          amendments: [],
          modeOfPayment: 'Annually',
          dateOfApplication: toIsoDate('2026-03-09'),
          dtiSecCdaNo: 'DTI-2021-01832',
          kindOfOrganization: 'Single Proprietorship',
          lin: 'LIN-2026-1102',
          taxIncentive: 'No',
          taxpayerLastName: 'Santos',
          taxpayerFirstName: 'Maria',
          taxpayerMiddleName: 'L.',
          businessName: 'Santos General Merchandise',
          tradeName: 'Santos Mart',
          businessStreet: 'National Highway',
          businessBarangay: 'Ili Norte',
          businessCity: 'San Juan',
          businessProvince: 'La Union',
          businessCpNo: '09171234567',
          businessEmail: 'santosmart@gmail.com',
          propertyIndexNo: 'PIN-7781',
          businessArea: '65',
          ownerStreet: 'National Highway',
          ownerBarangay: 'Ili Norte',
          ownerCity: 'San Juan',
          ownerProvince: 'La Union',
          ownerTelNo: '072-682-1001',
          ownerEmail: owner.email,
          totalEmployees: '8',
          employeesInLGU: '6',
          emergencyContactName: 'Paolo Santos',
          emergencyContactInfo: '09181234567',
          applicantSignature: 'Maria Santos',
          positionTitle: 'Owner',
          oathAccepted: true,
        },
        businessActivities: [
          {
            code: '4711',
            lineOfBusiness: 'Retail sale in non-specialized stores',
            noOfUnits: '1',
            capitalization: '250000',
            grossSales: '980000',
            essential: true,
          },
        ],
      },
      updates: [
        {
          at: '2026-03-10T10:15:00.000Z',
          changes: {
            status: 'Under Review',
            statusRemarks:
              'Initial documents are complete. Awaiting final compliance assessment.',
            assignedStaffName: staff.name,
            scheduleDate: toIsoDate('2026-03-24'),
            timeSlot: '9:00 AM – 10:00 AM',
          },
        },
      ],
    },
    {
      now: '2026-03-13T09:20:00.000Z',
      payload: {
        formData: {
          applicationTypes: ['Additional'],
          transferTypes: [],
          amendments: [],
          modeOfPayment: 'Quarterly',
          dateOfApplication: toIsoDate('2026-03-13'),
          dtiSecCdaNo: 'DTI-2021-01832',
          kindOfOrganization: 'Single Proprietorship',
          lin: 'LIN-2026-1103',
          taxIncentive: 'No',
          taxpayerLastName: 'Santos',
          taxpayerFirstName: 'Maria',
          taxpayerMiddleName: 'L.',
          businessName: 'Santos General Merchandise',
          tradeName: 'Santos Mart',
          businessStreet: 'National Highway',
          businessBarangay: 'Ili Norte',
          businessCity: 'San Juan',
          businessProvince: 'La Union',
          businessCpNo: '09171234567',
          businessEmail: 'santosmart@gmail.com',
          propertyIndexNo: 'PIN-7781',
          businessArea: '65',
          ownerStreet: 'National Highway',
          ownerBarangay: 'Ili Norte',
          ownerCity: 'San Juan',
          ownerProvince: 'La Union',
          ownerTelNo: '072-682-1001',
          ownerEmail: owner.email,
          totalEmployees: '10',
          employeesInLGU: '7',
          emergencyContactName: 'Paolo Santos',
          emergencyContactInfo: '09181234567',
          applicantSignature: 'Maria Santos',
          positionTitle: 'Owner',
          oathAccepted: true,
        },
        businessActivities: [
          {
            code: '5610',
            lineOfBusiness: 'Food stall / snack counter',
            noOfUnits: '1',
            capitalization: '180000',
            grossSales: '0',
            essential: false,
          },
        ],
      },
      updates: [
        {
          at: '2026-03-14T13:45:00.000Z',
          changes: {
            status: 'For Revision',
            statusRemarks:
              'Please upload the latest sanitary permit and zoning clearance.',
            assignedStaffName: staff.name,
            scheduleDate: toIsoDate('2026-03-25'),
            timeSlot: '1:00 PM – 2:00 PM',
          },
        },
      ],
    },
    {
      now: '2026-03-04T07:45:00.000Z',
      payload: {
        formData: {
          applicationTypes: ['New'],
          transferTypes: [],
          amendments: [],
          modeOfPayment: 'Annually',
          dateOfApplication: toIsoDate('2026-03-04'),
          dtiSecCdaNo: 'DTI-2026-04590',
          kindOfOrganization: 'Single Proprietorship',
          lin: 'LIN-2026-1098',
          taxIncentive: 'No',
          taxpayerLastName: 'Santos',
          taxpayerFirstName: 'Maria',
          taxpayerMiddleName: 'L.',
          businessName: 'Santos Home Essentials',
          tradeName: 'Home Essentials',
          businessStreet: 'Urbiztondo Road',
          businessBarangay: 'Urbiztondo',
          businessCity: 'San Juan',
          businessProvince: 'La Union',
          businessCpNo: '09171234567',
          businessEmail: 'homeessentials@gmail.com',
          propertyIndexNo: 'PIN-8821',
          businessArea: '48',
          ownerStreet: 'National Highway',
          ownerBarangay: 'Ili Norte',
          ownerCity: 'San Juan',
          ownerProvince: 'La Union',
          ownerTelNo: '072-682-1001',
          ownerEmail: owner.email,
          totalEmployees: '4',
          employeesInLGU: '4',
          emergencyContactName: 'Paolo Santos',
          emergencyContactInfo: '09181234567',
          applicantSignature: 'Maria Santos',
          positionTitle: 'Owner',
          oathAccepted: true,
        },
        businessActivities: [
          {
            code: '4759',
            lineOfBusiness: 'Retail sale of household goods',
            noOfUnits: '1',
            capitalization: '320000',
            grossSales: '0',
            essential: true,
          },
        ],
      },
      updates: [
        {
          at: '2026-03-05T11:30:00.000Z',
          changes: {
            status: 'Under Review',
            statusRemarks: 'Site inspection completed. Routing for final approval.',
            assignedStaffName: staff.name,
            scheduleDate: toIsoDate('2026-03-21'),
            timeSlot: '8:00 AM – 9:00 AM',
          },
        },
        {
          at: '2026-03-06T15:10:00.000Z',
          changes: {
            status: 'Approved',
            statusRemarks:
              'Business permit approved. Please proceed to release and claiming.',
            assignedStaffName: staff.name,
            scheduleDate: toIsoDate('2026-03-22'),
            timeSlot: '10:00 AM – 11:00 AM',
          },
        },
      ],
    },
    {
      now: '2026-03-18T06:50:00.000Z',
      payload: {
        formData: {
          applicationTypes: ['Transfer'],
          transferTypes: ['Location'],
          amendments: [],
          modeOfPayment: 'Bi-Annually',
          dateOfApplication: toIsoDate('2026-03-18'),
          dtiSecCdaNo: 'DTI-2021-01832',
          kindOfOrganization: 'Single Proprietorship',
          lin: 'LIN-2026-1108',
          taxIncentive: 'No',
          taxpayerLastName: 'Santos',
          taxpayerFirstName: 'Maria',
          taxpayerMiddleName: 'L.',
          businessName: 'Santos General Merchandise',
          tradeName: 'Santos Mart',
          businessStreet: 'National Highway',
          businessBarangay: 'Ili Sur',
          businessCity: 'San Juan',
          businessProvince: 'La Union',
          businessCpNo: '09171234567',
          businessEmail: 'santosmart@gmail.com',
          propertyIndexNo: 'PIN-9980',
          businessArea: '72',
          ownerStreet: 'National Highway',
          ownerBarangay: 'Ili Norte',
          ownerCity: 'San Juan',
          ownerProvince: 'La Union',
          ownerTelNo: '072-682-1001',
          ownerEmail: owner.email,
          totalEmployees: '9',
          employeesInLGU: '7',
          emergencyContactName: 'Paolo Santos',
          emergencyContactInfo: '09181234567',
          applicantSignature: 'Maria Santos',
          positionTitle: 'Owner',
          oathAccepted: true,
        },
        businessActivities: [
          {
            code: '4711',
            lineOfBusiness: 'Retail sale in non-specialized stores',
            noOfUnits: '1',
            capitalization: '0',
            grossSales: '1020000',
            essential: true,
          },
        ],
      },
      updates: [],
    },
  ];

  payloads.forEach((item) => {
    let application = buildApplicationRecord({
      payload: item.payload,
      currentUser: owner,
      existingApplications: applications,
      now: item.now,
    });

    item.updates.forEach((update) => {
      application = applyStatusUpdate({
        application,
        changes: update.changes,
        actorName: staff.name,
        now: update.at,
      });
    });

    applications.unshift(application);
  });

  return applications.sort(
    (left, right) => new Date(right.updatedAt) - new Date(left.updatedAt)
  );
}

export function createSeedData() {
  const users = SEED_USERS.map((user) => ({ ...user }));
  const applications = buildSeedApplications(users);
  const content = createDefaultContent();
  const settings = createDefaultSettings();
  const notificationLog = [];

  return { users, applications, content, settings, notificationLog };
}
