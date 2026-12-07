export interface AuthUser {
  userId: number;
  email: string;
  fullName: string;
  roleId: number;
  roleName: 'SuperAdmin' | 'Admin' | 'Employee';
  officeId: number;
  officeCode: string;
  officeName: string;
  mustChangePassword?: boolean;
}

export interface EmployeeExcelImportResult {
  importedCount: number;
  skippedCount: number;
  errors: string[];
  importedEmployees: EmployeeListItem[];
}

export interface PageTreeNode {
  pageId: number;
  parentPageId: number | null;
  pageKey: string;
  pageTitle: string;
  routePath: string | null;
  iconName: string | null;
  displayOrder: number;
  isMenuVisible: boolean;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  treeLevel: number;
  children: PageTreeNode[];
}

export interface LoginResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: AuthUser;
  authorizedPages: PageTreeNode[];
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface Office {
  officeId: number;
  officeCode: string;
  officeName: string;
  city: string;
  country: string;
  address: string;
  phone: string | null;
  email: string | null;
  timeZone: string;
  currencyCode: string;
  isHeadOffice: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface Department {
  departmentId: number;
  officeId: number;
  officeName: string;
  departmentCode: string;
  departmentName: string;
  description: string | null;
  isActive: boolean;
}

export interface Designation {
  designationId: number;
  officeId: number;
  officeName: string;
  designationCode: string;
  designationName: string;
  levelRank: number;
  isActive: boolean;
}

export interface EmployeeListItem {
  employeeId: number;
  officeId: number;
  officeName: string;
  employeeCode: string;
  fullName: string;
  maskedCnic: string;
  officialEmail: string;
  phoneNumber: string;
  departmentName: string;
  designationName: string;
  employmentType: string;
  employmentStatus: string;
  joiningDate: string;
  grossSalary: number;
}

export interface EmployeeDetail {
  employeeId: number;
  officeId: number;
  officeName: string;
  employeeCode: string;
  fullName: string;
  fatherOrSpouseName: string;
  cnic: string;
  dateOfBirth: string;
  gender: string;
  maritalStatus: string;
  bloodGroup: string | null;
  profilePhotoUrl: string | null;
  personalEmail: string | null;
  officialEmail: string;
  phoneNumber: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  currentAddress: string;
  permanentAddress: string;
  city: string;
  country: string;
  departmentId: number;
  departmentName: string;
  designationId: number;
  designationName: string;
  reportingManagerId: number | null;
  reportingManagerName: string | null;
  employmentType: string;
  joiningDate: string;
  probationEndDate: string | null;
  employmentStatus: string;
  bankName: string;
  bankBranchCode: string | null;
  bankAccountTitle: string;
  bankAccountNumber: string;
  basicSalary: number;
  allowances: number;
  grossSalary: number;
  taxStatus: string;
  ntn: string | null;
  userId: number | null;
  isSensitiveDataMasked: boolean;
  createdAt: string;
  generatedTempPassword?: string | null;
  emailDeliveryStatus?: string | null;
}

export interface PageDto {
  pageId: number;
  parentPageId: number | null;
  pageKey: string;
  pageTitle: string;
  routePath: string | null;
  iconName: string | null;
  displayOrder: number;
  isActive: boolean;
  isMenuVisible: boolean;
}

export interface RoleDto {
  roleId: number;
  roleName: string;
  description: string;
}

export interface RolePagePermission {
  pageId: number;
  parentPageId: number | null;
  pageKey: string;
  pageTitle: string;
  treeLevel: number;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
}

export interface UserDto {
  userId: number;
  officeId: number;
  officeName: string;
  roleId: number;
  roleName: string;
  email: string;
  fullName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  linkedEmployeeId?: number | null;
  linkedEmployeeCode?: string | null;
  linkedEmployeeName?: string | null;
  creationType?: string;
  createdByName?: string | null;
  updatedBy?: number | null;
  updatedByName?: string | null;
  updatedAt?: string | null;
}

export interface AuditLog {
  auditLogId: number;
  officeId: number | null;
  userId: number | null;
  userEmail: string | null;
  userFullName: string | null;
  action: string;
  entityName: string;
  entityId: string | null;
  oldValues: string | null;
  newValues: string | null;
  ipAddress: string | null;
  timestampUtc: string;
}

export interface PayrollSchedule {
  payrollScheduleId: number;
  officeId: number;
  officeName: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  officialEmail: string;
  departmentName: string;
  payYear: number;
  payMonth: number;
  basicSalary: number;
  allowances: number;
  bonus: number;
  deductions: number;
  netSalary: number;
  scheduleScope: string;
  slipGenerated: boolean;
  slipGeneratedAtUtc: string | null;
  slipNumber: string | null;
  emailGenerated: boolean;
  emailGeneratedAtUtc: string | null;
  emailStatus: string;
  paymentStatus: string;
  cnic?: string;
}

export interface GeneratedSlip {
  payrollScheduleId: number;
  slipNumber: string;
  officeName: string;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  designationName: string;
  payYear: number;
  payMonth: number;
  basicSalary: number;
  allowances: number;
  bonus: number;
  deductions: number;
  netSalary: number;
  bankName: string;
  maskedBankAccount: string;
  generatedAtUtc: string;
}

export interface GeneratedEmailPreview {
  payrollScheduleId: number;
  toEmail: string;
  subject: string;
  body: string;
  generatedAtUtc: string;
  attachmentFileName?: string | null;
}

export interface PayrollExistingItem {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  slipGenerated: boolean;
  emailGenerated: boolean;
  createdByName: string | null;
  createdAtUtc: string;
}

export interface PayrollExistingCheck {
  hasExisting: boolean;
  existingCount: number;
  missingCount: number;
  slipsGeneratedCount: number;
  emailsGeneratedCount: number;
  createdByName: string | null;
  lastCreatedAtUtc: string | null;
  existingItems: PayrollExistingItem[];
}

export interface AuditLogFacets {
  actions: string[];
  entities: string[];
  users: { userId: number; fullName: string; email: string }[];
}

export interface EmailDeliveryLog {
  emailLogId: number;
  officeId: number | null;
  userId: number | null;
  employeeId: number | null;
  recipientEmail: string;
  subject: string;
  status: string;
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAtUtc: string;
}

export interface AttendanceRecord {
  attendanceId: number;
  officeId: number;
  officeName: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  attendanceDate: string;
  checkInUtc: string | null;
  checkOutUtc: string | null;
  status: string;
  remarks: string | null;
}
