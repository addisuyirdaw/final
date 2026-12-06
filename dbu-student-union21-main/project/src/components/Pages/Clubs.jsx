import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams, useSearchParams, Link } from "react-router-dom";
import { Users, Calendar, Award, Search, Filter, Plus, MapPin, Mail, Phone, Globe, Trash2, Edit, FileText, CheckCircle, XCircle, AlertCircle, AlertTriangle, Loader, MoreVertical, UserMinus, Download, Upload, BookOpen, X, DollarSign, Sparkles, Send, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "../../contexts/AuthContext";
import { CertificateTemplate } from "../CertificateTemplate";
import { useNotifications } from "../../contexts/NotificationContext";
import { apiService } from "../../services/api";
import toast from "react-hot-toast";
import { getPublicVerificationUrl } from "../../utils/verification";
import { resolveCertificateSignatories } from "../../utils/certificateSignatories";
import bookingLogo from "../../assets/club-logos/booking.png";
import careerLogo from "../../assets/club-logos/career.png";
import truthLogo from "../../assets/club-logos/truth.png";
import ideaLogo from "../../assets/club-logos/idea.png";
import lawLogo from "../../assets/club-logos/law.png";
import mechanicalLogo from "../../assets/club-logos/mechanical.png";
import { RotaractRecruitmentModal, RotaractApplicationDetailsModal } from "./RotaractRecruitmentModal";
import { NewClubProposalModal } from "../ClubProposals/NewClubProposalModal";
import { ProposalSuccessModal } from "../ClubProposals/ProposalSuccessModal";
import { ProposalStatusLookupModal } from "../ClubProposals/ProposalStatusLookupModal";
import { AdminClubProposalsModal } from "../ClubProposals/AdminClubProposalsModal";
import { ClubDirectory } from "../Clubs/ClubDirectory";
import {
  CLUB_CATEGORIES,
  CLUB_CAMPUSES,
  isAuthorizedClubManager,
  isCampusAdminUser
} from "../../utils/clubHelpers";

const DEFAULT_LOGOS = {
  "Book Club": bookingLogo,
  "Booking": bookingLogo,
  "Career Development": careerLogo,
  "Career": careerLogo,
  "Truth Culture": truthLogo,
  "Idea Hub": ideaLogo,
  "Law Club": lawLogo,
  "Law": lawLogo,
  "Mechanical Engineering": mechanicalLogo,
  "Mechanical Engineering Club": mechanicalLogo,
  "Mechanical": mechanicalLogo,
  "Civil Engineering": mechanicalLogo, // Using as placeholder
  "Civil Engineering Club": mechanicalLogo,
  "Civil": mechanicalLogo
};

const FALLBACK_DBU_CLUBS = [
  {
    "_id": "6aa071cdc96e9d8546761ad1",
    "id": "6aa071cdc96e9d8546761ad1",
    "name": "Booking Club",
    "category": "Academic",
    "description": "Official Booking Club",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa0886fd6a311dadc475500",
        "status": "approved"
      },
      {
        "user": "6aa317a0f4eebfcfa42ad06a",
        "status": "approved"
      },
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "approved"
      },
      {
        "user": "6aa81cc724a60133627bd0d9",
        "status": "approved"
      },
      {
        "user": "6aa92187ee145ed3c3e8578e",
        "status": "approved"
      },
      {
        "user": "6aa8c7b99680b71db76a8cd2",
        "status": "approved"
      },
      {
        "user": "6aaaef4d70f414f979795c7d",
        "status": "approved"
      },
      {
        "user": "6aad083eb1bdb9398e7b77cb",
        "status": "approved"
      },
      {
        "user": "6aad0bb5b1bdb9398e7b8605",
        "status": "approved"
      },
      {
        "user": "6ab81c24196cbe5bd6467e14",
        "status": "approved"
      },
      {
        "user": "6ab829311f9761cece2bdd88",
        "status": "approved"
      },
      {
        "user": "6ad25399d7d0bbc1c9a85399",
        "status": "approved"
      },
      {
        "user": "6ad25399d7d0bbc1c9a85399",
        "status": "approved"
      },
      {
        "user": "6adb62b542e09dcdf4029e4c",
        "status": "approved"
      },
      {
        "user": "6adb62b542e09dcdf4029e4c",
        "status": "approved"
      },
      {
        "user": "6adb62b542e09dcdf4029e4c",
        "status": "approved"
      },
      {
        "user": "6ae76ff0ee10139b27410ba7",
        "status": "approved"
      },
      {
        "user": "6aeafe23537d5358dbae81ce",
        "status": "approved"
      },
      {
        "user": "6aecd0afb36185fa1637fe28",
        "status": "approved"
      },
      {
        "user": "6aecd542b36185fa16384719",
        "status": "approved"
      },
      {
        "user": "6aecda3ab36185fa1638883d",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aeccc10b36185fa163794e3",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "approved"
      },
      {
        "user": "6aef5b66167131624ac42b7e",
        "status": "approved"
      },
      {
        "user": "6af00df8e065d743fa20cfd0",
        "status": "approved"
      },
      {
        "user": "6af01ee7e065d743fa21d29d",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aeec867c83371376343e3ec",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af0a3c9dcceb616922c41ca",
        "status": "approved"
      }
    ],
    "events": [
      {
        "title": "hgfh",
        "description": "gfhg",
        "date": "2026-09-10T00:00:00.000Z",
        "location": "gfhgf",
        "attendees": [
          "6aa7ce30d2215dfea29937be",
          "6aa317a0f4eebfcfa42ad06a"
        ],
        "status": "ongoing",
        "activeCheckIn": true,
        "_id": "6aa2854175a25d753c61d9c3",
        "createdAt": "2026-09-10T10:24:01.309Z",
        "updatedAt": "2026-09-25T21:35:08.340Z",
        "attendanceCode": "36EA11"
      }
    ]
  },
  {
    "_id": "6aa071cdc96e9d8546761ad4",
    "id": "6aa071cdc96e9d8546761ad4",
    "name": "Mechanical Club",
    "category": "Academic",
    "description": "Official Mechanical Club",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa0886fd6a311dadc475500",
        "status": "pending"
      },
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      }
    ],
    "events": []
  },
  {
    "_id": "6aa071cec96e9d8546761ad7",
    "id": "6aa071cec96e9d8546761ad7",
    "name": "Civil Engineering Club",
    "category": "Academic",
    "description": "Official Civil Engineering Club",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa0886fd6a311dadc475500",
        "status": "approved"
      },
      {
        "user": "6aa317a0f4eebfcfa42ad06a",
        "status": "approved"
      },
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "pending"
      },
      {
        "user": "6aace57f7fd41b9b674c017e",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6aa071cec96e9d8546761ada",
    "id": "6aa071cec96e9d8546761ada",
    "name": "Idea Hub",
    "category": "Academic",
    "description": "Official Idea Hub",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa0886fd6a311dadc475500",
        "status": "approved"
      },
      {
        "user": "6aa317a0f4eebfcfa42ad06a",
        "status": "approved"
      },
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "approved"
      },
      {
        "user": "6aad225ab1bdb9398e7bacc0",
        "status": "approved"
      },
      {
        "user": "6aad6c440bc75a67c0169a01",
        "status": "approved"
      },
      {
        "user": "6aa96b1f0a68e4dbf54987af",
        "status": "approved"
      },
      {
        "user": "6ab7aa5abb6e90477972a04c",
        "status": "approved"
      },
      {
        "user": "6ab8eb7146dd4a1ba0610369",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "pending"
      },
      {
        "user": "6af03466e065d743fa232c9d",
        "status": "approved"
      },
      {
        "user": "6aeec867c83371376343e3ec",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6aa071cec96e9d8546761add",
    "id": "6aa071cec96e9d8546761add",
    "name": "Career Development Club",
    "category": "Academic",
    "description": "Official Career Development Club",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa0886fd6a311dadc475500",
        "status": "rejected"
      },
      {
        "user": "6aa317a0f4eebfcfa42ad06a",
        "status": "approved"
      },
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "approved"
      },
      {
        "user": "6aaa20eb9ed1df75d6fe5e95",
        "status": "approved"
      },
      {
        "user": "6aad6c440bc75a67c0169a01",
        "status": "approved"
      },
      {
        "user": "6aaecb35d70a897f7efe86ac",
        "status": "approved"
      },
      {
        "user": "6ab7ba46bb6e90477973072e",
        "status": "approved"
      },
      {
        "user": "6aace57f7fd41b9b674c017e",
        "status": "approved"
      },
      {
        "user": "6ab81c24196cbe5bd6467e14",
        "status": "approved"
      },
      {
        "user": "6ab8a245f83a5e501430e631",
        "status": "approved"
      },
      {
        "user": "6ab8c311b403c85195629f48",
        "status": "approved"
      },
      {
        "user": "6acce46486dbcafc2e9c914f",
        "status": "approved"
      },
      {
        "user": "6aea3e53b5795537990933be",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6aeafe23537d5358dbae81ce",
        "status": "approved"
      },
      {
        "user": "6aeb1a61e92a8856b7d420d8",
        "status": "approved"
      },
      {
        "user": "6aeccc00b36185fa16378d08",
        "status": "approved"
      },
      {
        "user": "6aeb0271537d5358dbae9fe5",
        "status": "approved"
      },
      {
        "user": "6aecd0afb36185fa1637fe28",
        "status": "approved"
      },
      {
        "user": "6aecd542b36185fa16384719",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aeccc10b36185fa163794e3",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af0106ee065d743fa20f748",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "approved"
      },
      {
        "user": "6af017fce065d743fa21903c",
        "status": "approved"
      },
      {
        "user": "6af01d81e065d743fa21ba09",
        "status": "approved"
      },
      {
        "user": "6af01ee7e065d743fa21d29d",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af06e0ce065d743fa2530d4",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      }
    ],
    "events": [
      {
        "title": "we",
        "description": "",
        "date": "2026-10-08T00:00:00.000Z",
        "location": "",
        "resourceId": null,
        "attendees": [],
        "expectedAttendance": 4,
        "hasExternalGuests": false,
        "isOffCampus": false,
        "riskFlags": [],
        "status": "draft",
        "submittedBy": null,
        "submittedAt": null,
        "reviewedBy": null,
        "reviewedAt": null,
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6ac7e605875e3831cae2371a",
        "createdAt": "2026-10-08T18:50:45.082Z",
        "updatedAt": "2026-10-08T18:50:45.082Z"
      }
    ]
  },
  {
    "_id": "6aa071cfc96e9d8546761ae0",
    "id": "6aa071cfc96e9d8546761ae0",
    "name": "Law Association Club",
    "category": "Academic",
    "description": "Official Law Association Club",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa0886fd6a311dadc475500",
        "status": "approved"
      },
      {
        "user": "6aa7ad1fd2215dfea29928c8",
        "status": "approved"
      },
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "approved"
      },
      {
        "user": "6aacdc147fd41b9b674bf37d",
        "status": "approved"
      },
      {
        "user": "6ab8ad6ab403c8519562420f",
        "status": "approved"
      },
      {
        "user": "6ab8b2aeb403c8519562513a",
        "status": "approved"
      },
      {
        "user": "6ad0ece3b19cf700d9b2808f",
        "status": "approved"
      },
      {
        "user": "6ad25399d7d0bbc1c9a85399",
        "status": "approved"
      },
      {
        "user": "6aea3a96b57955379909199a",
        "status": "approved"
      },
      {
        "user": "6aeb0271537d5358dbae9fe5",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "6af00de6e065d743fa20cbe9",
        "status": "pending"
      },
      {
        "user": "6aea3e53b5795537990933be",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "6aeec867c83371376343e3ec",
        "status": "approved"
      },
      {
        "user": "6af06e0ce065d743fa2530d4",
        "status": "approved"
      },
      {
        "user": "6aecd542b36185fa16384719",
        "status": "approved"
      }
    ],
    "events": [
      {
        "title": "gdfgdf",
        "description": "Traveling? On public Wi-Fi? Need to get around location restrictions? It's time to get your content on your terms, with the whole-device protection of Brave VPN. Access content anywhere Protect up to 10 devices Unlimited with speeds up to 500mbps Desktop, Android, & iOS No logs policy Independent software & infrastructure audits Cancel any time 7-day free trial",
        "date": "2026-09-15T00:00:00.000Z",
        "location": "block 34",
        "attendees": [],
        "status": "draft",
        "submittedBy": null,
        "submittedAt": null,
        "reviewedBy": null,
        "reviewedAt": null,
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6aa986ac00e36925c7846c5b",
        "createdAt": "2026-09-15T17:55:56.273Z",
        "updatedAt": "2026-09-15T17:55:56.273Z"
      }
    ]
  },
  {
    "_id": "6aa071cfc96e9d8546761ae3",
    "id": "6aa071cfc96e9d8546761ae3",
    "name": "Truth Culture Club",
    "category": "Academic",
    "description": "Official Truth Culture Club",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa0886fd6a311dadc475500",
        "status": "approved"
      },
      {
        "user": "6aa7ad1fd2215dfea29928c8",
        "status": "approved"
      },
      {
        "user": "6aa8fd900cb162fcd02e2f25",
        "status": "approved"
      },
      {
        "user": "6aacdc147fd41b9b674bf37d",
        "status": "approved"
      },
      {
        "user": "6aad6c440bc75a67c0169a01",
        "status": "approved"
      },
      {
        "user": "6aad6c480bc75a67c0169a67",
        "status": "approved"
      },
      {
        "user": "6aecd075b36185fa1637f6fa",
        "status": "approved"
      },
      {
        "user": "6ab7f3e0564584586bc90697",
        "status": "approved"
      },
      {
        "user": "6af06e0ce065d743fa2530d4",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6aa3eacb9d08f3f55690e40b",
    "id": "6aa3eacb9d08f3f55690e40b",
    "name": "Tecktonic Club",
    "category": "Technology",
    "description": "teck based club",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa96b1f0a68e4dbf54987af",
        "status": "approved"
      },
      {
        "user": "6aad225ab1bdb9398e7bacc0",
        "status": "approved"
      },
      {
        "user": "6aad65920bc75a67c016902e",
        "status": "approved"
      },
      {
        "user": "6ab7ba46bb6e90477973072e",
        "status": "approved"
      },
      {
        "user": "6ab7ba6dbb6e904779730a26",
        "status": "approved"
      },
      {
        "user": "6ab81fdb196cbe5bd6468aed",
        "status": "approved"
      },
      {
        "user": "6ab8a6bdf83a5e501430ee8d",
        "status": "approved"
      },
      {
        "user": "6ab8b2c0b403c851956252df",
        "status": "approved"
      },
      {
        "user": "6ab8c311b403c85195629f48",
        "status": "approved"
      },
      {
        "user": "6abaaeb796d04a342fa27b71",
        "status": "approved"
      },
      {
        "user": "6abb44fa291699e5f8356905",
        "status": "approved"
      },
      {
        "user": "6abbdf37f1d16d2cdcfc59b8",
        "status": "approved"
      },
      {
        "user": "6abf5a1e626d0ed99aa4a79a",
        "status": "approved"
      },
      {
        "user": "6adf24aa655e5b50366fd3b9",
        "status": "approved"
      },
      {
        "user": "6ae740ca961aa58cc64cc65d",
        "status": "approved"
      },
      {
        "user": "6aeccc00b36185fa16378d08",
        "status": "approved"
      },
      {
        "user": "6aeccccfb36185fa1637ac09",
        "status": "approved"
      },
      {
        "user": "6aeccd3bb36185fa1637bc1c",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aed5800420caaa98edc4084",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aefff40e065d743fa2006a1",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af020aee065d743fa21f5c0",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      }
    ],
    "events": []
  },
  {
    "_id": "6aa79f23d2215dfea2991eb0",
    "id": "6aa79f23d2215dfea2991eb0",
    "name": "Rotaract Club of Debre Berhan",
    "category": "Service",
    "description": "Rotaract is a global community of young adults who come together to develop leadership skills, build connections, exchange ideas, and create positive change through community service.",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa7a037d2215dfea2991f84",
        "status": "approved"
      },
      {
        "user": "6aa7c06ad2215dfea2992e31",
        "status": "approved"
      },
      {
        "user": "6aa7c6b5d2215dfea2993245",
        "status": "approved"
      },
      {
        "user": "6aa805fec639a4c7627d966f",
        "status": "approved"
      },
      {
        "user": "6aa8175724a60133627bc90e",
        "status": "approved"
      },
      {
        "user": "6aa81cc724a60133627bd0d9",
        "status": "approved"
      },
      {
        "user": "6aa82ca18399b4149e1eeb7f",
        "status": "approved"
      },
      {
        "user": "6aa85a48929f7dc3ecdc3403",
        "status": "approved"
      },
      {
        "user": "6aa86a6a3177b2bae94eaa36",
        "status": "approved"
      },
      {
        "user": "6aa8184d24a60133627bcac5",
        "status": "approved"
      },
      {
        "user": "6aa8b290d81f578b263666d7",
        "status": "approved"
      },
      {
        "user": "6aa8f3ed0cb162fcd02e2740",
        "status": "approved"
      },
      {
        "user": "6aa8fd900cb162fcd02e2f25",
        "status": "approved"
      },
      {
        "user": "6aa913b49a10d90dd8735e1c",
        "status": "approved"
      },
      {
        "user": "6aa92bacae6b651f952c3205",
        "status": "approved"
      },
      {
        "user": "6aa981540a68e4dbf549a07d",
        "status": "approved"
      },
      {
        "user": "6aaa20eb9ed1df75d6fe5e95",
        "status": "approved"
      },
      {
        "user": "6aa96b1f0a68e4dbf54987af",
        "status": "approved"
      },
      {
        "user": "6aa8c7b99680b71db76a8cd2",
        "status": "approved"
      },
      {
        "user": "6aab920be03a907101d99169",
        "status": "approved"
      },
      {
        "user": "6aab92b0e03a907101d993ed",
        "status": "approved"
      },
      {
        "user": "6aaba51cfe8381516e2a9897",
        "status": "approved"
      },
      {
        "user": "6aabcdeee70b11982fd22885",
        "status": "approved"
      },
      {
        "user": "6aabdde851326fe8e8f65870",
        "status": "approved"
      },
      {
        "user": "6aacdc147fd41b9b674bf37d",
        "status": "approved"
      },
      {
        "user": "6aad6c480bc75a67c0169a67",
        "status": "approved"
      },
      {
        "user": "6aad6c440bc75a67c0169a01",
        "status": "approved"
      },
      {
        "user": "6aad6b990bc75a67c0169942",
        "status": "approved"
      },
      {
        "user": "6aa975850a68e4dbf54996f7",
        "status": "approved"
      },
      {
        "user": "6aad8a1e605c91841dca2f75",
        "status": "approved"
      },
      {
        "user": "6aadb1d245767ad698ce77b6",
        "status": "approved"
      },
      {
        "user": "6aa82beb8399b4149e1eea2e",
        "status": "approved"
      },
      {
        "user": "6ab7ba46bb6e90477973072e",
        "status": "approved"
      },
      {
        "user": "6ab7fe64564584586bc919b2",
        "status": "approved"
      },
      {
        "user": "6ab7fba8564584586bc90f20",
        "status": "approved"
      },
      {
        "user": "6aa81e9824a60133627bd54d",
        "status": "approved"
      },
      {
        "user": "6ab21a5c8f47b5ecaba1b81d",
        "status": "approved"
      },
      {
        "user": "6ab6aa001453ce0f80c6f11a",
        "status": "approved"
      },
      {
        "user": "6acce46486dbcafc2e9c914f",
        "status": "approved"
      },
      {
        "user": "6adda3e4fc020d2adac4be2d",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6aa7ad1fd2215dfea29928c8",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6ad86bbff2d634d59754abfb",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aedc1c402b7d814a3f8e89c",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af00729e065d743fa20711f",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af03c48e065d743fa23520a",
        "status": "approved"
      },
      {
        "user": "6ab7f3e0564584586bc90697",
        "status": "approved"
      },
      {
        "user": "6aeec867c83371376343e3ec",
        "status": "approved"
      },
      {
        "user": "6af06e0ce065d743fa2530d4",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af0a3c9dcceb616922c41ca",
        "status": "approved"
      }
    ],
    "events": [
      {
        "title": "Build meaningful connections 💡 Develop your skills ,Serve your community ,Become a leader",
        "description": "A new chapter of service, friendship, leadership, and impact is about to begin! ❤️💙  We are excited to announce the Launch of Rotaract Club of Debre Berhan — bringing together young people who are ready to connect, grow, serve, lead, and create lasting change. 🌍✨ 🤝 Build meaningful connections 💡 Develop your skills 🌱 Serve your community 🚀 Become a leader ⭐️ Create lasting impact And guess what? 👀🔥  🎉 A special launch event is coming soon! 📍 Debre Berhan University – Main Campus 📅 Date & time — ቅዳሜ 30/01/19 ከቀኑ 8፡00 ጀምሮ   This is more than a club. It’s an opportunity to be part of something bigger.  ✨ Stay tuned. The countdown begins now!",
        "date": "2026-03-01T00:00:00.000Z",
        "location": "PR HALL",
        "resourceId": null,
        "attendees": [],
        "expectedAttendance": 100,
        "hasExternalGuests": true,
        "isOffCampus": false,
        "riskFlags": [
          {
            "code": "EXTERNAL_GUEST",
            "generatedAt": "2026-11-08T12:55:44.523Z",
            "_id": "6af07150e065d743fa25865e"
          }
        ],
        "status": "pending_approval",
        "submittedBy": "6aa7a037d2215dfea2991f84",
        "submittedAt": "2026-11-08T12:55:44.548Z",
        "reviewedBy": null,
        "reviewedAt": null,
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6ac7775d56a360a7f48fe759",
        "createdAt": "2026-10-08T10:58:38.036Z",
        "updatedAt": "2026-11-08T12:55:44.647Z"
      },
      {
        "title": "A new chapter of service, friendship, leadership, and impact is about to begin",
        "description": "We are excited to announce the Launch of Rotaract Club of Debre Berhan — bringing together young people who are ready to connect, grow, serve, lead, and create lasting change. 🌍✨ 🤝 Build meaningful connections 💡 Develop your skills 🌱 Serve your community 🚀 Become a leader ⭐️ Create lasting impact And guess what?",
        "date": "2026-03-01T00:00:00.000Z",
        "location": "PR HALL",
        "resourceId": null,
        "attendees": [],
        "expectedAttendance": 101,
        "hasExternalGuests": true,
        "isOffCampus": false,
        "riskFlags": [],
        "status": "draft",
        "submittedBy": null,
        "submittedAt": null,
        "reviewedBy": null,
        "reviewedAt": null,
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6ac77a0956a360a7f48fee55",
        "createdAt": "2026-10-08T11:10:01.484Z",
        "updatedAt": "2026-10-08T11:10:01.484Z"
      },
      {
        "title": "Rotract clubs",
        "description": "",
        "date": "2026-10-08T00:00:00.000Z",
        "location": "Block",
        "resourceId": null,
        "attendees": [],
        "expectedAttendance": 198,
        "hasExternalGuests": false,
        "isOffCampus": true,
        "riskFlags": [],
        "status": "draft",
        "submittedBy": null,
        "submittedAt": null,
        "reviewedBy": null,
        "reviewedAt": null,
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6ac7dce2fa24204816d61db1",
        "createdAt": "2026-10-08T18:11:46.287Z",
        "updatedAt": "2026-10-08T18:11:46.287Z"
      }
    ]
  },
  {
    "_id": "6aa7a041d2215dfea2991fe0",
    "id": "6aa7a041d2215dfea2991fe0",
    "name": "Finance Club",
    "category": "Academic",
    "description": "finance",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "approved"
      },
      {
        "user": "6aa96b1f0a68e4dbf54987af",
        "status": "approved"
      },
      {
        "user": "6aaecb35d70a897f7efe86ac",
        "status": "approved"
      },
      {
        "user": "6ab8a245f83a5e501430e631",
        "status": "approved"
      },
      {
        "user": "6ab8c311b403c85195629f48",
        "status": "approved"
      },
      {
        "user": "6ab8c311b403c85195629f48",
        "status": "approved"
      },
      {
        "user": "6abcc425baa862e05329e191",
        "status": "approved"
      },
      {
        "user": "6ae76ff0ee10139b27410ba7",
        "status": "approved"
      },
      {
        "user": "6aec108aca819bab45abc57f",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "6af0862757dc8bb2fbf89ca5",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6aacc9397fd41b9b674bce9b",
    "id": "6aacc9397fd41b9b674bce9b",
    "name": "Charity Club",
    "category": "Cultural",
    "description": "The Begoadragot Charity Club is a student-led organization dedicated to serving the local community through outreach, fundraising, and volunteer activities. The club organizes regular events to raise awareness and support for underprivileged groups, including food drives, health and education campaigns, and community service projects. Its purpose is to foster a spirit of generosity and social responsibility among students while making a tangible difference in the lives of those in need.",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aaccc3d7fd41b9b674bd617",
        "status": "approved"
      },
      {
        "user": "6aacdc147fd41b9b674bf37d",
        "status": "approved"
      },
      {
        "user": "6aad083eb1bdb9398e7b77cb",
        "status": "approved"
      },
      {
        "user": "6aad0bb5b1bdb9398e7b8605",
        "status": "approved"
      },
      {
        "user": "6aad0eeab1bdb9398e7b8ed3",
        "status": "approved"
      },
      {
        "user": "6aad6c480bc75a67c0169a67",
        "status": "approved"
      },
      {
        "user": "6aa81cc724a60133627bd0d9",
        "status": "approved"
      },
      {
        "user": "6ab21a5c8f47b5ecaba1b81d",
        "status": "approved"
      },
      {
        "user": "6aa96b1f0a68e4dbf54987af",
        "status": "approved"
      },
      {
        "user": "6ab62c93676a31bbb2027b02",
        "status": "approved"
      },
      {
        "user": "6ab658c91251bb8a1566ff53",
        "status": "approved"
      },
      {
        "user": "6aa82beb8399b4149e1eea2e",
        "status": "approved"
      },
      {
        "user": "6ab6aa001453ce0f80c6f11a",
        "status": "approved"
      },
      {
        "user": "6ab7a50bbb6e9047797292c3",
        "status": "approved"
      },
      {
        "user": "6ab7c1d0bb6e904779734662",
        "status": "approved"
      },
      {
        "user": "6ab7aa5abb6e90477972a04c",
        "status": "approved"
      },
      {
        "user": "6abbde8cf1d16d2cdcfc5902",
        "status": "approved"
      },
      {
        "user": "6aca5f6a6a15dad44d04b921",
        "status": "approved"
      },
      {
        "user": "6aca61646a15dad44d04c160",
        "status": "approved"
      },
      {
        "user": "6acce46486dbcafc2e9c914f",
        "status": "approved"
      },
      {
        "user": "6ad84777ed175fa7ffe6ff7f",
        "status": "approved"
      },
      {
        "user": "6abcc425baa862e05329e191",
        "status": "approved"
      },
      {
        "user": "6aa7ad1fd2215dfea29928c8",
        "status": "approved"
      },
      {
        "user": "6aea3a96b57955379909199a",
        "status": "approved"
      },
      {
        "user": "6aea3e53b5795537990933be",
        "status": "approved"
      },
      {
        "user": "6aeadb36537d5358dbadd7d6",
        "status": "approved"
      },
      {
        "user": "6ae4cbe5708f446495e18482",
        "status": "approved"
      },
      {
        "user": "6aeade11537d5358dbadf2a2",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6aeafe23537d5358dbae81ce",
        "status": "approved"
      },
      {
        "user": "6aeb0271537d5358dbae9fe5",
        "status": "approved"
      },
      {
        "user": "6aeb0366537d5358dbaea8ef",
        "status": "pending"
      },
      {
        "user": "6aeb1a61e92a8856b7d420d8",
        "status": "approved"
      },
      {
        "user": "6aeb1b2de92a8856b7d42845",
        "status": "approved"
      },
      {
        "user": "6aeb51dbe54888799cc8ac3e",
        "status": "approved"
      },
      {
        "user": "6aec6c762085dcbff5530cc1",
        "status": "approved"
      },
      {
        "user": "6aecd542b36185fa16384719",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aece8460765fba7dbcc3893",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aed610b420caaa98edc4e41",
        "status": "approved"
      },
      {
        "user": "6aeccc10b36185fa163794e3",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aeb0b82c71f0faf19e23b81",
        "status": "approved"
      },
      {
        "user": "6aeb721da64cfe1aaf30a6c1",
        "status": "approved"
      },
      {
        "user": "6aedc1c402b7d814a3f8e89c",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aeebe45c424e5a9d89185e6",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af00b85e065d743fa20acfe",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af0134be065d743fa212aad",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "approved"
      },
      {
        "user": "6af017fce065d743fa21903c",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af024afe065d743fa22533e",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af03466e065d743fa232c9d",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "6ab7f3e0564584586bc90697",
        "status": "approved"
      },
      {
        "user": "6af06e0ce065d743fa2530d4",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "6af077ebe065d743fa25af42",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "null",
        "status": "pending"
      }
    ],
    "events": [
      {
        "title": "Welcome and registration",
        "description": "For the purpose of welcome to new academic year and new interested students",
        "date": "2019-01-11T00:00:00.000Z",
        "location": "LH-01",
        "resourceId": null,
        "attendees": [],
        "expectedAttendance": 0,
        "hasExternalGuests": true,
        "isOffCampus": true,
        "riskFlags": [
          {
            "code": "EXTERNAL_GUEST",
            "generatedAt": "2026-09-18T05:53:13.809Z",
            "_id": "6aacd1c97fd41b9b674be738"
          },
          {
            "code": "OFF_CAMPUS",
            "generatedAt": "2026-09-18T05:53:13.809Z",
            "_id": "6aacd1c97fd41b9b674be739"
          }
        ],
        "status": "completed",
        "submittedBy": "6aaccc3d7fd41b9b674bd617",
        "submittedAt": "2026-09-18T05:53:13.813Z",
        "reviewedBy": "6aa070704d5efab580be800a",
        "reviewedAt": "2026-09-18T09:56:51.109Z",
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6aacd1947fd41b9b674be578",
        "createdAt": "2026-09-18T05:52:20.790Z",
        "updatedAt": "2026-09-18T10:07:15.812Z",
        "attendanceCode": "87D2C1"
      },
      {
        "title": "Welcome",
        "description": "We join together and sharing the greating",
        "date": "2019-01-11T00:00:00.000Z",
        "location": "LH-01",
        "resourceId": null,
        "attendees": [],
        "expectedAttendance": 0,
        "hasExternalGuests": true,
        "isOffCampus": false,
        "riskFlags": [],
        "status": "draft",
        "submittedBy": null,
        "submittedAt": null,
        "reviewedBy": null,
        "reviewedAt": null,
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6aad0a71b1bdb9398e7b8080",
        "createdAt": "2026-09-18T09:54:57.050Z",
        "updatedAt": "2026-09-18T09:54:57.050Z"
      },
      {
        "title": "ffghgf",
        "description": "",
        "date": "2026-10-08T00:00:00.000Z",
        "location": "block",
        "resourceId": null,
        "attendees": [],
        "expectedAttendance": 324,
        "hasExternalGuests": false,
        "isOffCampus": false,
        "riskFlags": [],
        "status": "draft",
        "submittedBy": null,
        "submittedAt": null,
        "reviewedBy": null,
        "reviewedAt": null,
        "rejectionReason": null,
        "activeCheckIn": false,
        "_id": "6ac7e4db875e3831cae2349e",
        "createdAt": "2026-10-08T18:45:47.821Z",
        "updatedAt": "2026-10-08T18:45:47.821Z"
      }
    ]
  },
  {
    "_id": "6ab7a9a0bb6e904779729efc",
    "id": "6ab7a9a0bb6e904779729efc",
    "name": "Food Engineering Student Association club",
    "category": "Academic",
    "description": "Building Engineers, Empowering Innovators, Serving Communities.",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6ab7aa5abb6e90477972a04c",
        "status": "approved"
      },
      {
        "user": "6ab7b4bdbb6e90477972d92e",
        "status": "approved"
      },
      {
        "user": "6aba6a36b46e425a3743adb3",
        "status": "approved"
      },
      {
        "user": "6abb6febd345969ce9ac98c9",
        "status": "approved"
      },
      {
        "user": "6aca6f2e8d86569a0c6aa5bf",
        "status": "approved"
      },
      {
        "user": "6ae4cbe5708f446495e18482",
        "status": "approved"
      },
      {
        "user": "6ae76ff0ee10139b27410ba7",
        "status": "approved"
      },
      {
        "user": "6ae779601f5bf63f38b6e92c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6af03466e065d743fa232c9d",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6ab8b28db403c8519562503d",
    "id": "6ab8b28db403c8519562503d",
    "name": "Hohe Tesfa Club",
    "category": "Social",
    "description": "......",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6ab8eb7146dd4a1ba0610369",
        "status": "approved"
      },
      {
        "user": "6aea3e53b5795537990933be",
        "status": "approved"
      },
      {
        "user": "6aed5800420caaa98edc4084",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6ac8da4b7ff387dc5ffa3ac8",
    "id": "6ac8da4b7ff387dc5ffa3ac8",
    "name": "DBU Legal Practice and Advocacy Club",
    "category": "Academic",
    "description": "CLUBS for law students",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6ac8dbc27ff387dc5ffa408d",
        "status": "approved"
      },
      {
        "user": "6aea3a96b57955379909199a",
        "status": "approved"
      },
      {
        "user": "6aeb0366537d5358dbaea8ef",
        "status": "approved"
      },
      {
        "user": "6aeccc10b36185fa163794e3",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "pending"
      },
      {
        "user": "6aeb51dbe54888799cc8ac3e",
        "status": "approved"
      },
      {
        "user": "6aeec867c83371376343e3ec",
        "status": "approved"
      },
      {
        "user": "6aecd542b36185fa16384719",
        "status": "approved"
      },
      {
        "user": "6af06e0ce065d743fa2530d4",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6adb74ea023857c4eca1a167",
    "id": "6adb74ea023857c4eca1a167",
    "name": "Debate Society",
    "category": "Academic",
    "description": "Developing critical thinking and public speaking skills through competitive debates.",
    "founded": "2015",
    "status": "active",
    "meetingSchedule": "Weekly on Fridays at 4:00 PM",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6aa070704d5efab580be800a",
        "status": "approved"
      },
      {
        "user": "6aed4aaa420caaa98edc2ab2",
        "status": "approved"
      },
      {
        "user": "6af0106ee065d743fa20f748",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "approved"
      },
      {
        "user": "6aeec867c83371376343e3ec",
        "status": "approved"
      },
      {
        "user": "6aecd542b36185fa16384719",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6adf2158655e5b50366fccff",
    "id": "6adf2158655e5b50366fccff",
    "name": "Hult Prize Club",
    "category": "Other",
    "description": "The Hult Prize challenges young people around the world to solve the planet's most pressing issues through social entrepreneurship.",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "Weekly",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "6adf24aa655e5b50366fd3b9",
        "status": "approved"
      },
      {
        "user": "6aa7ce30d2215dfea29937be",
        "status": "approved"
      },
      {
        "user": "6aace5f47fd41b9b674c0305",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6ae9d923e42eb7705313ba1c",
        "status": "approved"
      },
      {
        "user": "6aa7ad1fd2215dfea29928c8",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6aa7c178d2215dfea2992f6f",
        "status": "approved"
      },
      {
        "user": "6ae9da45e42eb7705313c1e7",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6ab7ba46bb6e90477973072e",
        "status": "approved"
      },
      {
        "user": "6af01523e065d743fa21520e",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af06e0ce065d743fa2530d4",
        "status": "approved"
      }
    ],
    "events": []
  },
  {
    "_id": "6aefe98cacd84f6c0748dabc",
    "id": "6aefe98cacd84f6c0748dabc",
    "name": "DBU Creative Arts & Design Club",
    "category": "Arts",
    "description": "Fostering a vibrant community for student artists to explore pencil sketching, painting, digital graphics, and visual storytelling while nurturing creative talents across campus.",
    "founded": "2026",
    "status": "active",
    "meetingSchedule": "To be announced",
    "officeLocation": "Student Center",
    "contactEmail": "",
    "contactPhone": "",
    "members": [
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6af0106ee065d743fa20f748",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      },
      {
        "user": "6aed4aaa420caaa98edc2ab2",
        "status": "approved"
      },
      {
        "user": "6af04cdce065d743fa23a12a",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "rejected"
      },
      {
        "user": "6aeec867c83371376343e3ec",
        "status": "approved"
      },
      {
        "user": "null",
        "status": "approved"
      }
    ],
    "events": []
  }
];

export function Clubs() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const isAcademicAdmin = user?.role === 'academic_affairs';
  const isCampusAdmin = isCampusAdminUser(user);
  const isCoordinator = user?.role === 'clubs_coordinator' || user?.role === 'admin' || isCampusAdmin;
  const loginMatch = user?.isAdmin === true || user?.role === 'admin' || user?.role === 'system_admin' || user?.username === 'dbu10101020';
  // isLeader is derived from the currently open club details — safe to use in render
  const { markAsSeen } = useNotifications();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedCampus, setSelectedCampus] = useState(() =>
    isCampusAdminUser(user) ? user.managedCampus : "All Campuses"
  );
  const [sortBy, setSortBy] = useState("name");
  const [searchTerm, setSearchTerm] = useState("");
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState(null);
  const [showNewClubForm, setShowNewClubForm] = useState(false);
  const [activeCertificateData, setActiveCertificateData] = useState(null);
  const certificateIssuanceInProgress = useRef(false);
  const [missingAmharicNamePrompt, setMissingAmharicNamePrompt] = useState(null);
  const [missingAmharicNameInput, setMissingAmharicNameInput] = useState("");
  const [missingAmharicNameLoading, setMissingAmharicNameLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingClubId, setEditingClubId] = useState(null);
  const [newClub, setNewClub] = useState({
    name: "",
    category: "Academic",
    campus: "Main Campus",
    description: "",
    imageFile: null,
    imagePreview: "",
    contactEmail: "",
    contactPhone: "",
    website: "",
    officeLocation: "",
    meetingSchedule: "",
    requirements: "",
    requireApproval: true,
  });
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showRotaractModal, setShowRotaractModal] = useState(false);
  const [submittingRotaract, setSubmittingRotaract] = useState(false);
  const [submittingJoin, setSubmittingJoin] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(null);
  useEffect(() => {
    try {
      localStorage.removeItem("dbu_applied_club_ids");
    } catch (_) {}
  }, []);

  useEffect(() => {
    if (isCampusAdmin && user?.managedCampus) {
      setSelectedCampus(user.managedCampus);
      setNewClub((prev) => ({ ...prev, campus: user.managedCampus }));
    }
  }, [isCampusAdmin, user?.managedCampus]);

  // ── Club Proposals Feature State ──
  const [showNewProposalModal, setShowNewProposalModal] = useState(false);
  const [showProposalSuccessModal, setShowProposalSuccessModal] = useState(false);
  const [proposalSuccessDetails, setProposalSuccessDetails] = useState(null);
  const [showStatusLookupModal, setShowStatusLookupModal] = useState(false);
  const [initialLookupReferenceId, setInitialLookupReferenceId] = useState("");
  const [showAdminProposalsModal, setShowAdminProposalsModal] = useState(false);
  const [pendingProposalsCount, setPendingProposalsCount] = useState(0);
  const [viewingApplication, setViewingApplication] = useState(null);
  const [selectedClub, setSelectedClub] = useState(null);
  const [joinFormData, setJoinFormData] = useState({
    fullName: "",
    studentId: "",
    department: "",
    year: "1st Year",
    contact: "",
    background: "",
  });
  const [joinRequests, setJoinRequests] = useState([]);
  const [showJoinRequests, setShowJoinRequests] = useState(false);
  const [selectedClubDetails, setSelectedClubDetails] = useState(null);
  const [showClubDetails, setShowClubDetails] = useState(false);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState('overview');
  // Component-level isLeader: true when the logged-in user is a club leader (president, VP, secretary, treasurer)
  const isLeader = (() => {
    const userId = user?._id || user?.id;
    if (!userId || !selectedClubDetails) return false;
    const getLeaderId = (leader) => {
      if (!leader) return '';
      return String(leader._id || leader);
    };
    const presidentId = getLeaderId(selectedClubDetails?.leadership?.president);
    const vpId = getLeaderId(selectedClubDetails?.leadership?.vicePresident);
    const secId = getLeaderId(selectedClubDetails?.leadership?.secretary);
    const tresId = getLeaderId(selectedClubDetails?.leadership?.treasurer);
    const uid = String(userId);
    return uid === presidentId || uid === vpId || uid === secId || uid === tresId;
  })();

  // Report states
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportFormData, setReportFormData] = useState({
    title: "",
    description: "",
    date: new Date().toISOString().split('T')[0],
    documentUrl: "",
    file: null,
    reportType: "ACTIVITY"
  });
  const [pendingReports, setPendingReports] = useState([]);
  const [showPendingReports, setShowPendingReports] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  // Handover state
  const [clubHandovers, setClubHandovers] = useState([]);
  const [handoversLoading, setHandoversLoading] = useState(false);
  const [showHandoverForm, setShowHandoverForm] = useState(false);
  const [editingHandover, setEditingHandover] = useState(null);
  const [handoverFormData, setHandoverFormData] = useState({
    termYear: '', achievements: '', challenges: '', lessonsLearned: '', recommendations: '', pendingDeadlines: '', keyRelationships: ''
  });

  // Renewal state
  const [clubRenewals, setClubRenewals] = useState([]);
  const [renewalsLoading, setRenewalsLoading] = useState(false);
  const [showRenewalForm, setShowRenewalForm] = useState(false);
  const [editingRenewal, setEditingRenewal] = useState(null);
  const [renewalFormData, setRenewalFormData] = useState({
    academicYear: '', operatingIntent: false, presidentConfirmation: false, notes: ''
  });
  const [reportFeedback, setReportFeedback] = useState("");
  const [showReportReviewModal, setShowReportReviewModal] = useState(false);
  const [clubReports, setClubReports] = useState([]);
  const [showClubReports, setShowClubReports] = useState(false);

  // Assign Manager states
  const [showAssignManagerModal, setShowAssignManagerModal] = useState(false);
  const [assignUserSearchTerm, setAssignUserSearchTerm] = useState("");
  const [searchedUsers, setSearchedUsers] = useState([]);

  // Messaging states
  const [showAskModal, setShowAskModal] = useState(false);
  const [askContent, setAskContent] = useState("");
  const [showInboxModal, setShowInboxModal] = useState(false);
  const [inboxMessages, setInboxMessages] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyContent, setReplyContent] = useState("");
  
  // Restriction & Action Menu states
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionReason, setRestrictionReason] = useState("");
  const [selectedMemberForAction, setSelectedMemberForAction] = useState(null);
  const [activeDropdownId, setActiveDropdownId] = useState(null);

  // Member Reports View for Manager
  const [managerPendingReports, setManagerPendingReports] = useState([]);
  const [showManagerPendingReports, setShowManagerPendingReports] = useState(false);

  // Club Projects (Phase 1B-1)
  const [clubProjects, setClubProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null); // null = create, object = edit
  const [projectFormData, setProjectFormData] = useState({ title: '', description: '', status: 'planning', startDate: '', endDate: '' });
  const [selectedProject, setSelectedProject] = useState(null); // for detail view

  // Project Tasks (Phase 1B-2)
  const [projectTasks, setProjectTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskFormData, setTaskFormData] = useState({ title: '', description: '', status: 'todo', priority: 'medium', assignee: '', dueDate: '' });

  // Club Announcements (Phase 1B-3)
  const [clubAnnouncements, setClubAnnouncements] = useState([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [announcementFormData, setAnnouncementFormData] = useState({ 
    title: '', content: '', type: 'GENERAL', audienceType: 'ALL_MEMBERS', 
    relatedEvent: '', relatedProject: '', relatedTask: '', 
    requiresAcknowledgement: false, deadline: '' 
  });
  const [announcementFilter, setAnnouncementFilter] = useState('ALL');

  // Expandable member panel per card
  const [expandedClubId, setExpandedClubId] = useState(null);
  const [expandedClubData, setExpandedClubData] = useState({});

  // Live Check-in & Certification states
  const [checkInCode, setCheckInCode] = useState("");
  const [checkInTimeLeft, setCheckInTimeLeft] = useState(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [eligibleData, setEligibleData] = useState(null);
  const [suOfficers, setSuOfficers] = useState([]);
  const [serviceOfficers, setServiceOfficers] = useState([]);
  const [certRules, setCertRules] = useState({
    graduationYearRequired: true,
    activeMemberRequired: true,
    attendanceRatioRequired: true,
    portalActivityRequired: true,
  });
  const [togglingRule, setTogglingRule] = useState(null);
  const [loadingEligibility, setLoadingEligibility] = useState(false);
  const [showCreateEvent, setShowCreateEvent] = useState(false);
  const [eventForm, setEventForm] = useState({ 
    title: "", 
    description: "", 
    date: new Date().toISOString().split('T')[0], 
    location: "",
    resourceId: "",
    startTime: "",
    endTime: "",
    expectedAttendance: 0,
    hasExternalGuests: false,
    isOffCampus: false
  });
  const [systemResources, setSystemResources] = useState([]);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [startingSessionEventId, setStartingSessionEventId] = useState(null);
  const [endingSessionEventId, setEndingSessionEventId] = useState(null);

  // ── Global Admin Template Repository states ───────────────────────────────
  const [templates, setTemplates] = useState(() => {
    try {
      const cached = localStorage.getItem('cached_templates');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [showTemplateUpload, setShowTemplateUpload] = useState(false);
  const [templateForm, setTemplateForm] = useState({ title: '', description: '', category: 'Other', file: null });
  const [uploadingTemplate, setUploadingTemplate] = useState(false);

  // Evidence & Impact UI states
  const [outcomeFormEventId, setOutcomeFormEventId] = useState(null);
  const [outcomeForm, setOutcomeForm] = useState({
    objectives: "", results: "", outcomes: "", challenges: "", lessonsLearned: "", followUpActions: "", participantFeedbackMethod: "", participantFeedbackSummary: "", file: null
  });
  const [submittingOutcome, setSubmittingOutcome] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState(null);
  const [eventTransactions, setEventTransactions] = useState({});
  const [eventReports, setEventReports] = useState({});

  const fetchEligibility = async (clubId) => {
    setLoadingEligibility(true);
    try {
      const res = await apiService.verifyCertificateEligibility(clubId);
      if (res.success) {
        setEligibleData(res);
        if (res.ruleFlags) {
          setCertRules({
            graduationYearRequired: res.ruleFlags.graduationYearRequired ?? true,
            activeMemberRequired: res.ruleFlags.activeMemberRequired ?? true,
            attendanceRatioRequired: res.ruleFlags.attendanceRatioRequired ?? true,
            portalActivityRequired: res.ruleFlags.portalActivityRequired ?? true,
          });
        }
      }
    } catch (err) {
      console.error("Error fetching eligibility:", err);
    } finally {
      setLoadingEligibility(false);
    }
  };

  const fetchCertRules = async () => {
    try {
      const config = await apiService.getSystemConfig();
      if (config) {
        setCertRules({
          graduationYearRequired: config.graduationYearRequired ?? true,
          activeMemberRequired: config.activeMemberRequired ?? true,
          attendanceRatioRequired: config.attendanceRatioRequired ?? true,
          portalActivityRequired: config.portalActivityRequired ?? true,
        });
      }
    } catch (err) {
      console.error("Error fetching cert rules:", err);
    }
  };

  const handleToggleCertRule = async (key) => {
    setTogglingRule(key);
    try {
      const res = await apiService.toggleCertRule(key);
      if (res.success) {
        toast.success(res.message || "Rule status updated");
        setCertRules(prev => ({
          ...prev,
          [key]: res.value
        }));
        if (selectedClubDetails) {
          const clubId = selectedClubDetails._id || selectedClubDetails.id;
          fetchEligibility(clubId);
        }
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle rule");
    } finally {
      setTogglingRule(null);
    }
  };

  const handleCheckIn = async (e) => {
    e.preventDefault();
    const clean = checkInCode ? checkInCode.trim().toUpperCase() : "";
    if (!clean || clean.length < 4) {
      toast.error("Please enter a valid check-in code.");
      return;
    }
    setCheckingIn(true);
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      let res;
      try {
        res = await apiService.scanAttendance({ code: clean });
      } catch (_) {
        res = await apiService.checkInClub({ clubId, sessionCode: clean });
      }
      if (res && res.success) {
        toast.success(res.message || "Successfully checked in!");
        setCheckInCode("");
        // Refresh club details to get updated attendanceCount/attendees list
        const updatedDetails = await apiService.getClub(clubId);
        setSelectedClubDetails(updatedDetails);
        // Refresh eligibility data
        fetchEligibility(clubId);
      } else {
        toast.error(res?.message || "Invalid check-in code.");
      }
    } catch (err) {
      toast.error(err.message || "Check-in failed. Please try again.");
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!eventForm.title || !eventForm.date) {
      toast.error("Title and Date are required.");
      return;
    }
    setCreatingEvent(true);
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const res = await apiService.createClubEvent(clubId, eventForm);
      if (res.success) {
        toast.success("Event created successfully!");
        setEventForm({ title: "", description: "", date: new Date().toISOString().split('T')[0], location: "" });
        setShowCreateEvent(false);
        // FIX: Use the club returned directly from the create response instead of a
        // separate getClub() call that can fail auth and store a non-club object.
        // (Root cause of React Error #31 - object rendered as React child)
        const freshClub = res.club || null;
        if (freshClub && freshClub._id) {
          setSelectedClubDetails(freshClub);
          setClubs(prev => prev.map(c => (String(c._id || c.id) === String(clubId) ? { ...c, events: Array.isArray(freshClub.events) ? freshClub.events.length : (freshClub.events || 0) } : c)));
        } else {
          try {
            const updatedDetails = await apiService.getClub(clubId);
            const clubObj = (updatedDetails && updatedDetails._id) ? updatedDetails
              : (updatedDetails && updatedDetails.club && updatedDetails.club._id ? updatedDetails.club : null);
            if (clubObj) {
              setSelectedClubDetails(clubObj);
              setClubs(prev => prev.map(c => (String(c._id || c.id) === String(clubId) ? { ...c, events: Array.isArray(clubObj.events) ? clubObj.events.length : (clubObj.events || 0) } : c)));
            }
          } catch (_) { /* event created; UI refreshes on next navigation */ }
        }
      } else {
        toast.error(res.message || "Failed to create event");
      }
    } catch (err) {
      toast.error(err.message || "Failed to create event");
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleStartSession = async (eventId) => {
    setStartingSessionEventId(eventId);
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const res = await apiService.startCheckInSession(clubId, eventId);
      if (res.success) {
        toast.success(`Check-in started! Code: ${res.code}`);
        setCheckInTimeLeft(600);
        // Refresh club details
        const updatedDetails = await apiService.getClub(clubId);
        setSelectedClubDetails(updatedDetails);
      }
    } catch (err) {
      toast.error(err.message || "Failed to start session");
    } finally {
      setStartingSessionEventId(null);
    }
  };

  const handleSubmitEvent = async (eventId) => {
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const res = await apiService.submitClubEvent(clubId, eventId);
      if (res.success) {
        toast.success("Event submitted for approval!");
        const updatedDetails = await apiService.getClub(clubId);
        setSelectedClubDetails(updatedDetails);
      }
    } catch (err) {
      toast.error(err.message || "Failed to submit event");
    }
  };

  const handleReviewEvent = async (eventId, status) => {
    let rejectionReason = null;
    if (status === 'rejected') {
      rejectionReason = window.prompt("Please provide a reason for rejection:");
      if (!rejectionReason) return; // Cancelled
    }
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const res = await apiService.reviewClubEvent(clubId, eventId, status, rejectionReason);
      if (res.success) {
        toast.success(`Event ${status} successfully!`);
        const updatedDetails = await apiService.getClub(clubId);
        setSelectedClubDetails(updatedDetails);
      }
    } catch (err) {
      toast.error(err.message || `Failed to ${status} event`);
    }
  };

  const handleEndSession = async (eventId) => {
    if (!window.confirm("Are you sure you want to end this check-in session? This will lock attendance and process absent streaks.")) return;
    setEndingSessionEventId(eventId);
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const res = await apiService.endCheckInSession(clubId, eventId);
      if (res.success) {
        toast.success("Check-in ended. Absentee streaks processed!");
        // Refresh club details
        const updatedDetails = await apiService.getClub(clubId);
        setSelectedClubDetails(updatedDetails);
      }
    } catch (err) {
      toast.error(err.message || "Failed to end session");
    } finally {
      setEndingSessionEventId(null);
    }
  };

  // ── Evidence & Impact ───────────────────────────────────────────────────

  const toggleEvidenceView = async (eventId) => {
    if (expandedEventId === eventId) {
      setExpandedEventId(null);
      return;
    }
    setExpandedEventId(eventId);
    const clubId = selectedClubDetails._id || selectedClubDetails.id;

    // Fetch reports
    try {
      const reports = await apiService.getClubReports(clubId);
      const eventReport = reports.find(r => r.eventId === eventId);
      if (eventReport) {
        setEventReports(prev => ({ ...prev, [eventId]: eventReport }));
      }
    } catch (err) {
      console.error("Failed to fetch reports", err);
    }

    // Fetch transactions
    try {
      const txs = await apiService.getEventTransactions(clubId, eventId);
      const totalCost = txs.reduce((sum, tx) => sum + tx.amount, 0);
      setEventTransactions(prev => ({ ...prev, [eventId]: { totalCost, count: txs.length } }));
    } catch (err) {
      console.error("Failed to fetch transactions", err);
    }
  };

  const handleSaveOutcomeDraft = async (e) => {
    e.preventDefault();
    setSubmittingOutcome(true);
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const formData = new FormData();
      const targetEv = Array.isArray(selectedClubDetails?.events) ? selectedClubDetails.events.find(ev => ev._id === outcomeFormEventId) : null;
    formData.append("title", `Outcome Report: ${targetEv?.title || "Event"}`);
      formData.append("eventId", outcomeFormEventId);
      formData.append("status", "DRAFT");
      
      if (outcomeForm.objectives) formData.append("objectives", JSON.stringify([outcomeForm.objectives]));
      if (outcomeForm.results) formData.append("results", outcomeForm.results);
      if (outcomeForm.outcomes) formData.append("outcomes", JSON.stringify([{ description: outcomeForm.outcomes }]));
      if (outcomeForm.challenges) formData.append("challenges", outcomeForm.challenges);
      if (outcomeForm.lessonsLearned) formData.append("lessonsLearned", outcomeForm.lessonsLearned);
      if (outcomeForm.followUpActions) formData.append("followUpActions", JSON.stringify([outcomeForm.followUpActions]));
      
      if (outcomeForm.participantFeedbackSummary) {
        formData.append("participantFeedback", JSON.stringify({
          method: outcomeForm.participantFeedbackMethod || 'Survey',
          satisfactionSummary: outcomeForm.participantFeedbackSummary
        }));
      }

      if (outcomeForm.file) {
        formData.append("file", outcomeForm.file);
      }

      const existingReport = eventReports[outcomeFormEventId];
      if (existingReport && (existingReport.status === 'DRAFT' || existingReport.status === 'RETURNED')) {
        await apiService.updateEventOutcomeReport(existingReport._id, formData);
        toast.success("Draft updated successfully");
      } else {
        await apiService.submitClubReport(clubId, formData);
        toast.success("Draft created successfully");
      }
      
      setOutcomeFormEventId(null);
      setOutcomeForm({ objectives: "", results: "", outcomes: "", challenges: "", lessonsLearned: "", followUpActions: "", participantFeedbackMethod: "", participantFeedbackSummary: "", file: null });
      
      // Refresh
      const reports = await apiService.getClubReports(clubId);
      const updatedReport = reports.find(r => r.eventId === outcomeFormEventId);
      if (updatedReport) {
        setEventReports(prev => ({ ...prev, [outcomeFormEventId]: updatedReport }));
      }
    } catch (err) {
      toast.error(err.message || "Failed to save draft");
    } finally {
      setSubmittingOutcome(false);
    }
  };

  const handleSubmitOutcome = async (reportId) => {
    if (!window.confirm("Submit official report for review? You will no longer be able to edit it unless returned.")) return;
    try {
      await apiService.submitEventOutcomeReport(reportId);
      toast.success("Official report submitted for review.");
      
      // Refresh
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const reports = await apiService.getClubReports(clubId);
      const updatedReport = reports.find(r => r._id === reportId);
      if (updatedReport) {
        setEventReports(prev => ({ ...prev, [updatedReport.eventId]: updatedReport }));
      }
    } catch (err) {
      toast.error(err.message || "Failed to submit report");
    }
  };

  const handleDownloadCertificate = async (customData) => {
    const data = customData || eligibleData;
    const isPrivilegedIssuer =
      user?.isAdmin === true ||
      user?.role === 'admin' ||
      user?.role === 'system_admin' ||
      user?.role === 'clubs_coordinator' ||
      user?.role === 'clubAdmin' ||
      user?.role === 'club_admin';
    if (!data) return;
    if (!isPrivilegedIssuer && !data.eligible) return;

    const userId = (customData && customData.userId) ? customData.userId : (user?._id || user?.id || "");
    const isRep = data.isRepresentative || data.role === 'president';
    const isSample = !!data.isSample;
    const recipientAmName =
      data.studentNameAm ||
      data.nameAm ||
      (String(userId) === String(user?._id || user?.id) ? user?.nameAm : "");
    if (!isSample && (!recipientAmName || !/[ሀ-ፐ]/.test(recipientAmName))) {
      setMissingAmharicNamePrompt({ data, userId });
      setMissingAmharicNameInput("");
      return;
    }

    // ── Dynamic Signatories from Live Backend Data ──────────────────────────
    const { signatories, missing: missingSignatories } = resolveCertificateSignatories(
      suOfficers,
      serviceOfficers
    );
    if (!isSample && !signatories) {
      toast.error(`Certificate issuance is unavailable: ${missingSignatories.join("; ")}.`);
      return;
    }

    // ── Dynamic Dates (start = club join date, end = certificate issue date) ─
    // Ethiopian calendar converter
    const startJs = new Date(data.joinedAt || selectedClubDetails?.createdAt || "");
    const endJs = new Date(data.printDate || new Date());
    if (Number.isNaN(startJs.getTime()) || Number.isNaN(endJs.getTime())) {
      toast.error("The certificate service dates are unavailable; no certificate was issued.");
      return;
    }
    const formatDate = (date, calendar) =>
      Number.isNaN(date.getTime())
        ? ""
        : new Intl.DateTimeFormat(
            calendar === "ethiopic" ? "am-ET-u-ca-ethiopic" : "en-GB-u-ca-gregory",
            {
            day: "2-digit",
            month: calendar === "ethiopic" ? "long" : "2-digit",
            year: "numeric",
            }
          ).format(date);

    // ── Role labels ────────────────────────────────────────────────────────
    const studentRoleEn = isSample ? 'Active Member' : (isRep ? 'Club Representative' : 'Active Member');
    const studentRoleAm = isSample ? 'ንቁ አባል'         : (isRep ? 'የክለብ ተወካይ'          : 'ንቁ አባል');

    // ── Translate any English or transliterated club name to its canonical Amharic equivalent ──
    const getClubAmharicName = (enName) => {
      if (!enName) return 'የተማሪዎች ሕብረት ክለብ';
      const key = enName.toLowerCase().trim();
      const clubMap = {
        // Charity / Bego Adragot
        'charity club':          'በጎ አድራጎት ክለብ',
        'charity':               'በጎ አድራጎት ክለብ',
        'bego adragot':          'በጎ አድራጎት ክለብ',
        'bego adragot club':     'በጎ አድራጎት ክለብ',
        'begoo adragot':         'በጎ አድራጎት ክለብ',
        'begoadragot':           'በጎ አድራጎት ክለብ',
        'volunteer club':        'በጎ አድራጎት ክለብ',
        // Law
        'law club':              'የሕግ ክለብ',
        'law':                   'የሕግ ክለብ',
        // Career
        'career club':           'የሙያ ዕድገት ክለብ',
        'career':                'የሙያ ዕድገት ክለብ',
        'career development club': 'የሙያ ዕድገት ክለብ',
        // Debate
        'debate club':           'የክርክር ክለብ',
        'debate':                'የክርክር ክለብ',
        // Drama
        'drama club':            'የድራማ ክለብ',
        'drama':                 'የድራማ ክለብ',
        'theater club':          'የቴአትር ክለብ',
        // Science
        'science club':          'የሳይንስ ክለብ',
        'science':               'የሳይንስ ክለብ',
        // Technology
        'technology club':       'የቴክኖሎጂ ክለብ',
        'tech club':             'የቴክኖሎጂ ክለብ',
        'it club':               'የቴክኖሎጂ ክለብ',
        // Mechanical
        'mechanical club':       'የሜካኒካ ክለብ',
        'mechanical':            'የሜካኒካ ክለብ',
        // Sports
        'sports club':           'የስፖርት ክለብ',
        'sport club':            'የስፖርት ክለብ',
        'sports':                'የስፖርት ክለብ',
        // Art
        'art club':              'የጥበብ ክለብ',
        'arts club':             'የጥበብ ክለብ',
        'art':                   'የጥበብ ክለብ',
        // Booking / Library
        'booking club':          'የቡኪንግ ክለብ',
        'booking':               'የቡኪንግ ክለብ',
        // Idea / Innovation
        'idea club':             'የሃሳብ ልውውጥ ክለብ',
        'idea':                  'የሃሳብ ልውውጥ ክለብ',
        'innovation club':       'የፈጠራ ሃሳብ ክለብ',
        // Truth
        'truth club':            'የእውነት ክለብ',
        'truth':                 'የእውነት ክለብ',
        // Environmental
        'environmental club':    'የአካባቢ ጥበቃ ክለብ',
        'environment club':      'የአካባቢ ጥበቃ ክለብ',
        // Entrepreneurship
        'entrepreneurship club': 'የስራ ፈጠራ ክለብ',
        // Journalism / Media
        'journalism club':       'የጋዜጠኝነት ክለብ',
        'media club':            'የሚዲያ ክለብ',
        // Student Union
        'student union':         'የተማሪዎች ሕብረት',
        'student union club':    'የተማሪዎች ሕብረት ክለብ',
      };
      if (clubMap[key]) return clubMap[key];
      // Partial-match fallback — checks if stored name contains any known key
      for (const [k, v] of Object.entries(clubMap)) {
        if (key.includes(k)) return v;
      }
      // Generic fallback: just append "ክለብ" if not already Amharic-suffixed
      return /[ሀ-ፐ]/.test(enName) ? enName : '';
    };

    // ── Translate any English or transliterated club name to its canonical English equivalent ──
    const getClubEnglishName = (name) => {
      if (!name) return 'Student Union Club';
      const key = name.toLowerCase().trim();
      const clubMap = {
        // Charity / Bego Adragot
        'charity club':          'Charity Club',
        'charity':               'Charity Club',
        'bego adragot':          'Charity Club',
        'bego adragot club':     'Charity Club',
        'begoo adragot':         'Charity Club',
        'begoadragot':           'Charity Club',
        'volunteer club':        'Charity Club',
        // Law
        'law club':              'Law Club',
        'law':                   'Law Club',
        'law association':       'Law Association Club',
        'law association club':  'Law Association Club',
        // Career
        'career club':           'Career Club',
        'career':                'Career Club',
        'career development club': 'Career Development Club',
        // Debate
        'debate club':           'Debate Club',
        'debate':                'Debate Club',
        // Drama
        'drama club':            'Drama Club',
        'drama':                 'Drama Club',
        'theater club':          'Theater Club',
        // Science
        'science club':          'Science Club',
        'science':               'Science Club',
        // Technology
        'technology club':       'Technology Club',
        'tech club':             'Technology Club',
        'it club':               'Technology Club',
        // Mechanical
        'mechanical club':       'Mechanical Club',
        'mechanical':            'Mechanical Club',
        // Sports
        'sports club':           'Sports Club',
        'sport club':            'Sports Club',
        'sports':                'Sports Club',
        // Art
        'art club':              'Art Club',
        'arts club':             'Art Club',
        'art':                   'Art Club',
        // Booking / Library
        'booking club':          'Booking Club',
        'booking':               'Booking Club',
        // Idea / Innovation
        'idea club':             'Idea Club',
        'idea':                  'Idea Club',
        'idea hub':              'Idea Hub',
        'innovation club':       'Innovation Club',
        // Truth
        'truth club':            'Truth Club',
        'truth':                 'Truth Club',
        'truth culture club':    'Truth Culture Club',
        // Environmental
        'environmental club':    'Environmental Club',
        'environment club':      'Environmental Club',
        // Entrepreneurship
        'entrepreneurship club': 'Entrepreneurship Club',
        // Journalism / Media
        'journalism club':       'Journalism Club',
        'media club':            'Media Club',
        // Student Union
        'student union':         'Student Union',
        'student union club':    'Student Union Club',
      };
      if (clubMap[key]) return clubMap[key];
      // Partial-match fallback — checks if stored name contains any known key
      for (const [k, v] of Object.entries(clubMap)) {
        if (key.includes(k)) return v;
      }
      return name;
    };

    // ── Build the universal JSON schema for CertificateTemplate ───────────
    const rawClubName = String(data.clubName || selectedClubDetails?.name || "").trim();
    const clubNameEn = isSample && rawClubName ? getClubEnglishName(rawClubName) : rawClubName;
    const clubNameAm = String(data.clubNameAm || selectedClubDetails?.nameAm || "").trim() ||
      (isSample && rawClubName ? getClubAmharicName(rawClubName) : "");
    if (!isSample && (!clubNameEn || !clubNameAm)) {
      toast.error("The club's official English and Amharic names must both be configured before issuing a certificate.");
      return;
    }

    const startDateGC = `${formatDate(startJs, "gregory")} G.C`;
    const endDateGC = `${formatDate(endJs, "gregory")} G.C`;
    const startDateEC = `${formatDate(startJs, "ethiopic")} ዓ.ም`;
    const endDateEC = `${formatDate(endJs, "ethiopic")} ዓ.ም`;

    // ── Persist to database (idempotent — returns existing if already issued) ──
    // For sample/preview certificates we skip the DB call
    let certNumber   = '';
    let verifyCode   = '';
    let verifyUrl    = '';
    let certificateIssueDate = '';
    let canonicalRecipientName = data.studentName || data.name || "";
    let certificateSignatories = isSample ? null : signatories;

    if (!isSample) {
      if (certificateIssuanceInProgress.current) {
        toast.error('Certificate registration is already in progress. Please wait.');
        return;
      }

      certificateIssuanceInProgress.current = true;
      const issueToast = toast.loading('Registering certificate in official database...');
      try {
        const issueRes = await apiService.issueCertificate({
          studentId:         userId,
          studentName:       data.studentName || data.name || user?.name || '',
          studentUsername:   user?.username || '',
          studentDepartment: user?.department || '',
          studentYear:       user?.year || '',
          profileImage:      user?.profileImage || '',
          clubId:            selectedClubDetails?._id || data.clubId || '',
          clubName:          clubNameEn,
          clubNameAm,
          role:              studentRoleEn,
          roleAm:            studentRoleAm,
          joinedAt:          startJs.toISOString(),
          startDateGC,
          endDateGC,
          startDateEC,
          endDateEC,
        });
        toast.dismiss(issueToast);

        const issuedCertificate = issueRes?.certificate;
        if (issueRes?.success && issuedCertificate?.status === 'PENDING') {
          toast.success('Certificate request submitted. It has not been released and is awaiting admin review.');
          return;
        }
        const issuedCertificateNumber =
          typeof issuedCertificate?.certificateNumber === 'string'
            ? issuedCertificate.certificateNumber.trim()
            : '';
        const issuedVerificationCode =
          typeof issuedCertificate?.verificationCode === 'string'
            ? issuedCertificate.verificationCode.trim()
            : '';
        const issuedSignatories = issuedCertificate?.signatories;

        if (
          issueRes?.success &&
          issuedCertificateNumber &&
          issuedVerificationCode &&
          issuedSignatories?.president &&
          issuedSignatories?.studentDean
        ) {
          certNumber = issuedCertificateNumber;
          verifyCode = issuedVerificationCode;
          verifyUrl  = getPublicVerificationUrl(certNumber);
          certificateIssueDate = issuedCertificate.issueDate || '';
          canonicalRecipientName = issuedCertificate.studentName || canonicalRecipientName;
          certificateSignatories = issuedSignatories;
          if (issueRes.isExisting) {
            toast.success('Certificate retrieved from official registry.');
          } else {
            toast.success('Certificate registered in official DBU database.');
          }
        } else {
          toast.error(issueRes?.message || 'The certificate registry did not provide its official signatory snapshot.');
          return;
        }
      } catch (issueErr) {
        toast.dismiss(issueToast);
        console.error('Certificate issue error:', issueErr);
        toast.error(
          issueErr?.message
            ? `Certificate issuance failed: ${issueErr.message}`
            : 'Could not reach the certificate registry. No certificate was generated.'
        );
        return;
      } finally {
        certificateIssuanceInProgress.current = false;
      }
    }

    const recipientEnName = isSample
      ? canonicalRecipientName || user?.name || ""
      : canonicalRecipientName;
    const certPayload = {
      certificate_id:    certNumber,
      isSample,
      issue_date: certificateIssueDate,
      verification_code: verifyCode,
      verification_url:  verifyUrl,
      recipient_name_en: recipientEnName,
      recipient_name_am: recipientAmName,

      // Keep club names sourced from their separate English and Amharic fields
      club_name_en: clubNameEn,
      club_name_am: clubNameAm,

      // Dynamic Role Variables — populated per member
      student_role_en: studentRoleEn,
      student_role_am: studentRoleAm,

      start_date_gc: startDateGC,
      end_date_gc:   endDateGC,
      start_date_ec: startDateEC,
      end_date_ec:   endDateEC,

      university_logo_url: '',

      roles: {
        left_slot: {
          title_en:        certificateSignatories?.president.title || "",
          title_am:        certificateSignatories?.president.titleAm || "",
          current_name_en: certificateSignatories?.president.name || "",
          current_name_am: certificateSignatories?.president.nameAm || "",
          signature_url:   certificateSignatories?.president.signatureUrl || "",
        },
        right_slot: {
          title_en:        certificateSignatories?.studentDean.title || "",
          title_am:        certificateSignatories?.studentDean.titleAm || "",
          current_name_en: certificateSignatories?.studentDean.name || "",
          current_name_am: certificateSignatories?.studentDean.nameAm || "",
          signature_url:   certificateSignatories?.studentDean.signatureUrl || "",
        },
        official_seal_url: null,
      }
    };

    // Show the CertificateTemplate in a full-screen portal overlay
    setActiveCertificateData(certPayload);
  };

  const handleSaveMissingAmharicName = async () => {
    if (!missingAmharicNameInput.trim()) {
      toast.error("Please enter the Amharic name.");
      return;
    }
    
    try {
      setMissingAmharicNameLoading(true);
      const userId = missingAmharicNamePrompt.userId;
      const currentUserId = user?._id || user?.id;
      if (!userId) throw new Error("User ID not found to update.");

      let res;
      if (userId === currentUserId) {
        res = await apiService.updateProfile({ nameAm: missingAmharicNameInput.trim() });
      } else {
        res = await apiService.updateUser(userId, { nameAm: missingAmharicNameInput.trim() });
      }

      if (res.success) {
        toast.success("Amharic name saved successfully.");
        // Proceed with certificate generation
        const updatedData = { ...missingAmharicNamePrompt.data, nameAm: missingAmharicNameInput.trim() };
        setMissingAmharicNamePrompt(null);
        handleDownloadCertificate(updatedData);
      } else {
        throw new Error(res.message || "Failed to update user");
      }
    } catch (err) {
      toast.error(err.message || "Failed to save Amharic name");
      console.error(err);
    } finally {
      setMissingAmharicNameLoading(false);
    }
  };

  const handleDownloadRepCertificate = async (memberUserId, memberName) => {
    const loadToast = toast.loading("Generating representative certificate...");
    try {
      const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
      if (!clubId) throw new Error("Select a club before generating a certificate.");

      const res = await apiService.verifyCertificateEligibility(clubId, memberUserId);
      toast.dismiss(loadToast);
      if (res.success && res.eligible) {
        await handleDownloadCertificate({
          ...res,
          userId: memberUserId,
          studentName: res.studentName || memberName,
          isRepresentative: true
        });
      } else {
        toast.error("Failed to generate representative certificate: not eligible.");
      }
    } catch (err) {
      toast.dismiss(loadToast);
      toast.error(err.message || "Error generating certificate");
    }
  };

  const handleToggleCertificates = async () => {
    try {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const loadToast = toast.loading("Updating certificate status...");
      const res = await apiService.toggleCertificateDownload(clubId);
      toast.dismiss(loadToast);
      if (res.success) {
        toast.success(res.message);
        setSelectedClubDetails(prev => ({
          ...prev,
          certificateDownloadEnabled: res.certificateDownloadEnabled
        }));
      }
    } catch (err) {
      toast.error(err.message || "Error updating certificate status");
    }
  };

  useEffect(() => {
    if (window.location.hash === "#directory") {
      const scrollTimer = setTimeout(() => {
        const el = document.getElementById("directory");
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
        }
      }, 150);
      return () => clearTimeout(scrollTimer);
    }
  }, [loading]);

  useEffect(() => {
    if ((showCreateEvent || isCoordinator || user?.isAdmin) && systemResources.length === 0) {
      apiService.getResources()
        .then(res => setSystemResources(res.resources || []))
        .catch(err => console.error("Failed to load resources:", err));
    }
  }, [showCreateEvent, isCoordinator, user?.isAdmin]);

  useEffect(() => {
    if (showClubDetails && selectedClubDetails) {
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      const userId = user?._id || user?.id;
      const isApprovedMember = Array.isArray(selectedClubDetails.members) && selectedClubDetails.members.some(
        m => String(m.user?._id || m.user) === String(userId) && m.status === 'approved'
      );
      if (isApprovedMember || isLeader || isCoordinator) {
        fetchEligibility(clubId);
      } else {
        setEligibleData(null);
      }
    } else {
      setEligibleData(null);
    }
  }, [showClubDetails, selectedClubDetails?._id, selectedClubDetails?.id, user, isLeader, isCoordinator]);

  const { id: urlClubId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const manageClubIdParam = searchParams.get("manage");
  const queryParamQ = searchParams.get("q");
  const queryParamCategory = searchParams.get("category");

  useEffect(() => {
    if (queryParamQ !== null) {
      setSearchTerm(queryParamQ);
    }
    if (queryParamCategory) {
      setSelectedCategory(queryParamCategory);
    }
  }, [queryParamQ, queryParamCategory]);

  // ── Fetch templates once on mount and when user session is loaded ──────────
  const fetchTemplates = async () => {
    if (!user) return;
    setLoadingTemplates(true);
    try {
      const res = await apiService.getTemplates();
      const list = res.templates || [];
      setTemplates(list);
      localStorage.setItem('cached_templates', JSON.stringify(list));
    } catch (err) {
      console.error('Failed to fetch templates:', err);
    } finally {
      setLoadingTemplates(false);
    }
  };

  const handleUploadTemplate = async (e) => {
    e.preventDefault();
    if (!templateForm.file) return toast.error('Please select a file to upload');
    if (!templateForm.title.trim()) return toast.error('Please enter a title');
    setUploadingTemplate(true);
    try {
      const fd = new FormData();
      fd.append('file', templateForm.file);
      fd.append('title', templateForm.title.trim());
      fd.append('description', templateForm.description.trim());
      fd.append('category', templateForm.category);
      const res = await apiService.uploadTemplate(fd);
      if (res.success) {
        toast.success('Template uploaded successfully!');
        setTemplates(prev => {
          const updated = [res.template, ...prev];
          localStorage.setItem('cached_templates', JSON.stringify(updated));
          return updated;
        });
        setTemplateForm({ title: '', description: '', category: 'Other', file: null });
        setShowTemplateUpload(false);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to upload template');
    } finally {
      setUploadingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id) => {
    if (!window.confirm('Delete this template? This cannot be undone.')) return;
    try {
      await apiService.deleteTemplate(id);
      setTemplates(prev => {
        const updated = prev.filter(t => t._id !== id);
        localStorage.setItem('cached_templates', JSON.stringify(updated));
        return updated;
      });
      toast.success('Template deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete template');
    }
  };

  const fetchSuOfficers = async () => {
    try {
      const [officers, dean] = await Promise.all([
        apiService.getStudentUnionOfficers(),
        apiService.getStudentServiceOfficers()
      ]);
      if (officers && officers.length > 0) setSuOfficers(officers);
      if (dean && dean.length > 0) setServiceOfficers(dean);
    } catch (err) {
      console.error("Failed to fetch Student Union Officers:", err);
    }
  };

  useEffect(() => {
    fetchClubs();
    markAsSeen('clubs');
    fetchSuOfficers();

    const handleClickOutside = () => setActiveDropdownId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  useEffect(() => {
    if (user) {
      fetchTemplates();
      if (isCoordinator) {
        fetchCertRules();
      }
      if (isCoordinator || user.isAdmin) {
        apiService.getClubProposals({ limit: 1 })
          .then((res) => {
            if (res?.counts?.pending !== undefined) {
              setPendingProposalsCount(res.counts.pending);
            }
          })
          .catch(() => {});
      }
    }
  }, [user, isCoordinator]);

  const formatTime = (seconds) => {
    if (seconds === null || seconds === undefined) return "";
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  useEffect(() => {
    if (Array.isArray(selectedClubDetails?.events)) {
      const activeEvent = selectedClubDetails.events.find(e => e.activeCheckIn === true);
      if (activeEvent) {
        const elapsedSec = Math.floor((Date.now() - new Date(activeEvent.updatedAt).getTime()) / 1000);
        const remaining = Math.max(0, 600 - elapsedSec);
        if (remaining > 0) {
          setCheckInTimeLeft(remaining);
          return;
        }
      }
    }
    setCheckInTimeLeft(null);
  }, [selectedClubDetails]);

  useEffect(() => {
    if (checkInTimeLeft === null) return;

    if (checkInTimeLeft <= 0) {
      const activeEvent = Array.isArray(selectedClubDetails?.events) ? selectedClubDetails.events.find(e => e.activeCheckIn === true) : null;
      if (activeEvent) {
        const clubId = selectedClubDetails._id || selectedClubDetails.id;
        toast.error("Check-in session has expired and locked automatically.");
        
        apiService.endCheckInSession(clubId, activeEvent._id)
          .then(async (res) => {
            if (res.success) {
              const updatedDetails = await apiService.getClub(clubId);
              setSelectedClubDetails(updatedDetails);
            }
          })
          .catch(err => {
            console.log("Auto-end session response:", err.message);
            apiService.getClub(clubId).then(updated => {
              setSelectedClubDetails(updated);
            }).catch(() => {});
          });
      }
      setCheckInTimeLeft(null);
      return;
    }

    const timer = setTimeout(() => {
      setCheckInTimeLeft(prev => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearTimeout(timer);
  }, [checkInTimeLeft, selectedClubDetails?._id, selectedClubDetails?.id]);

  useEffect(() => {
    if (manageClubIdParam) {
      navigate(`/clubs/${manageClubIdParam}/manage`, { replace: true });
      return;
    }
    if (urlClubId) {
      navigate(`/clubs/${urlClubId}`, { replace: true });
    }
  }, [manageClubIdParam, urlClubId, navigate]);

  const handleViewPublicOverview = async (club) => {
    try {
      const clubId = club._id || club.id;
      if (typeof clubId === 'string' && clubId.startsWith('fallback-')) {
        setSelectedClub(club);
        setSelectedClubDetails(club);
        setActiveWorkspaceTab('overview');
        setShowClubDetails(true);
        return;
      }
      const detailedClub = await apiService.getClub(clubId);
      if (detailedClub) {
        setSelectedClub(club);
        setSelectedClubDetails(detailedClub);
        setActiveWorkspaceTab('overview');
        setShowClubDetails(true);
      }
    } catch (err) {
      if (club) {
        setSelectedClub(club);
        setSelectedClubDetails(club);
        setActiveWorkspaceTab('overview');
        setShowClubDetails(true);
      }
    }
  };

  const fetchClubs = async () => {
    try {
      setLoading(true);
      setDirectoryError(null);
      const response = await apiService.getClubs({ limit: 50 });

      // Handle different response structures
      let clubsData = [];
      if (Array.isArray(response)) {
        clubsData = response;
      } else if (response?.clubs && Array.isArray(response.clubs)) {
        clubsData = response.clubs;
      } else if (response?.data && Array.isArray(response.data)) {
        clubsData = response.data;
      } else if (response?.success && response.clubs) {
        clubsData = response.clubs;
      }

      const sortedClubs = [...(clubsData || [])].sort((a, b) => {
        const nameA = (a.name || "").toLowerCase();
        const nameB = (b.name || "").toLowerCase();
        return nameA.localeCompare(nameB);
      });
      setClubs(sortedClubs);
    } catch (error) {
      console.error("Failed to fetch clubs:", error?.message || error);
      setDirectoryError(error?.message || "Unable to load student clubs right now. Please try again.");
      setClubs([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredClubs = clubs.filter((club) => {
    const userId = user?._id || user?.id;
    const isUserMember = (club.userMembershipStatus === 'approved') || (userId && Array.isArray(club?.members) &&
      club.members.some(m => String(m?.user?._id || m?.user) === String(userId) && m?.status === 'approved'));

    const matchesCategory =
      selectedCategory === "All" ||
      (selectedCategory === "Joined" && isUserMember) ||
      (club.category && club.category.toLowerCase() === selectedCategory.toLowerCase());

    const matchesSearch =
      club.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      club.description?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const isRotaractClub = (club) => {
    if (!club) return false;
    const name = String(club.name || "").toLowerCase();
    const desc = String(club.description || "").toLowerCase();
    return name.includes("rotaract") || desc.includes("rotaract");
  };

  const handleJoinClub = (club) => {
    if (!club) return;

    if (user?.isAdmin && !isAcademicAdmin) {
      // Show club details/members for admin instead of join form
      handleViewMembers(club);
      return;
    }

    const clubId = String(club._id || club.id);
    const isUserLoggedIn = Boolean(user && (user._id || user.id));
    const validUserId = isUserLoggedIn ? String(user._id || user.id) : null;

    if (isUserLoggedIn) {
      // Check if already an approved active member (only for logged-in users)
      const activeMember = (club.userMembershipStatus === 'approved') || 
        (Array.isArray(club?.members) && club.members.some(m => m?.user && String(m?.user?._id || m?.user) === validUserId && m?.status === 'approved'));
      if (activeMember) {
        toast.success("You are already an active member of this club!");
        return;
      }

      // Check if pending in database (only for logged-in users)
      const isPending = (club.userMembershipStatus === 'pending') || 
        (Array.isArray(club?.members) && club.members.some(m => m?.user && String(m?.user?._id || m?.user) === validUserId && m?.status === 'pending'));
      if (isPending) {
        toast.error("Your join application for this club is already pending leadership review.");
        return;
      }
    }

    setSelectedClub(club);

    if (isRotaractClub(club)) {
      setShowJoinModal(false);
      setShowRotaractModal(true);
      return;
    }

    setShowRotaractModal(false);
    setJoinFormData({
      fullName: user?.name || "",
      studentId: user?.username || "",
      department: user?.department || "",
      year: user?.year || "1st Year",
      contact: user?.phoneNumber || user?.phone || user?.email || "",
      background: "",
    });
    setShowJoinModal(true);
  };

  const handleSubmitRotaractApplication = async (formData) => {
    if (!selectedClub) return;
    try {
      setSubmittingRotaract(true);
      const clubId = String(selectedClub._id || selectedClub.id);
      const response = await apiService.joinClub(clubId, {
        fullName: formData.fullName,
        studentId: formData.studentId,
        department: formData.department,
        year: formData.year,
        contact: formData.phone || formData.email,
        phone: formData.phone,
        email: formData.email,
        background: `[Rotaract Application] ${formData.motivation || ""}`,
        applicationData: formData
      });

      setShowRotaractModal(false);
      setSubmissionSuccess({
        clubName: selectedClub.name,
        studentId: formData.studentId || "N/A",
        fullName: formData.fullName,
        message: response?.message || "Rotaract recruitment application submitted successfully! Club leadership will verify your responses before approval."
      });

      toast.success(
        response?.message || 
        "Rotaract recruitment application submitted successfully! Club leadership will verify your responses before approval."
      );
      await fetchClubs();
    } catch (error) {
      console.warn("Backend unavailable, submitting Rotaract application via cloud fallback:", error);
      try {
        await fetch("https://script.google.com/macros/s/AKfycbxG4BseqySnV7RXP7V4Db_HAX7h7S21tHTu7MoE9Zn2wc2vqTzKY8BpeBt56mAvjnhf1w/exec", {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            fullName: formData.fullName,
            studentId: formData.studentId,
            department: formData.department,
            yearOfStudy: formData.year,
            phone: formData.phone || formData.contact,
            clubName: selectedClub.name,
            email: formData.email || ""
          })
        });

        setShowRotaractModal(false);
        setSubmissionSuccess({
          clubName: selectedClub.name,
          studentId: formData.studentId || "N/A",
          fullName: formData.fullName,
          message: "Rotaract recruitment application submitted successfully! Club leadership will verify your responses before approval."
        });

        toast.success("Rotaract recruitment application submitted successfully!");
      } catch (fallbackErr) {
        toast.error(error.message || "Failed to submit recruitment application");
      }
    } finally {
      setSubmittingRotaract(false);
    }
  };

  const handleSubmitJoinRequest = async (e) => {
    e.preventDefault();
    if (!selectedClub) return;

    const fullName = (joinFormData.fullName || user?.name || "").trim();
    const studentId = (joinFormData.studentId || user?.username || "").trim();
    const department = (joinFormData.department || user?.department || "").trim();
    const year = (joinFormData.year || user?.year || "1st Year").trim();
    const contact = (joinFormData.contact || user?.phoneNumber || user?.phone || user?.email || "").trim();
    const background = (joinFormData.background || "").trim();

    if (!fullName) {
      toast.error("Please enter your full name");
      return;
    }
    if (!studentId) {
      toast.error("Please enter your Student ID number");
      return;
    }
    if (!department) {
      toast.error("Please enter your department/field of study");
      return;
    }
    if (!year) {
      toast.error("Please select your academic year");
      return;
    }
    if (!contact) {
      toast.error("Please provide your phone number or email");
      return;
    }
    if (!background) {
      toast.error("Please explain why you want to join this club");
      return;
    }

    try {
      setSubmittingJoin(true);
      const clubId = String(selectedClub._id || selectedClub.id);
      const response = await apiService.joinClub(clubId, {
        fullName,
        studentId,
        department,
        year,
        contact,
        phone: contact,
        email: contact.includes("@") ? contact : "",
        background
      });

      setShowJoinModal(false);
      setJoinFormData({
        fullName: "",
        studentId: "",
        department: "",
        year: "1st Year",
        contact: "",
        background: "",
      });

      setSubmissionSuccess({
        clubName: selectedClub.name,
        studentId: studentId,
        fullName: fullName,
        message: response?.message || `Your membership application to ${selectedClub.name} was submitted successfully!`
      });

      toast.success(response?.message || "Application submitted successfully!");
      await fetchClubs();
    } catch (error) {
      console.warn("Backend unavailable, submitting via resilient cloud fallback:", error);
      try {
        await fetch("https://script.google.com/macros/s/AKfycbxG4BseqySnV7RXP7V4Db_HAX7h7S21tHTu7MoE9Zn2wc2vqTzKY8BpeBt56mAvjnhf1w/exec", {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            fullName,
            studentId,
            department,
            yearOfStudy: year,
            phone: contact,
            clubName: selectedClub?.name,
            email: contact.includes("@") ? contact : ""
          })
        });

        setShowJoinModal(false);
        setJoinFormData({
          fullName: "",
          studentId: "",
          department: "",
          year: "1st Year",
          contact: "",
          background: "",
        });

        setSubmissionSuccess({
          clubName: selectedClub.name,
          studentId: studentId,
          fullName: fullName,
          message: `Your membership application to ${selectedClub.name} was recorded successfully!`
        });

        toast.success("Application submitted successfully!");
      } catch (fallbackErr) {
        toast.error(error.message || "Failed to submit membership application");
      }
    } finally {
      setSubmittingJoin(false);
    }
  };

  // Projects API Logic (Phase 1B-1)
  const fetchClubProjects = async (clubId) => {
    if (!clubId) return;
    setProjectsLoading(true);
    try {
      const projects = await apiService.getClubProjects(clubId);
      setClubProjects(Array.isArray(projects) ? projects : []);
    } catch (err) {
      console.error('Failed to fetch projects:', err);
      setClubProjects([]);
    } finally {
      setProjectsLoading(false);
    }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!projectFormData.title.trim()) { toast.error('Project title is required'); return; }
    if (!projectFormData.description.trim()) { toast.error('Project description is required'); return; }
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    try {
      if (editingProject) {
        const updated = await apiService.updateClubProject(clubId, editingProject._id || editingProject.id, projectFormData);
        setClubProjects(prev => prev.map(p => (p._id || p.id) === (updated._id || updated.id) ? updated : p));
        toast.success('Project updated successfully');
      } else {
        const created = await apiService.createClubProject(clubId, projectFormData);
        setClubProjects(prev => [created, ...prev]);
        toast.success('Project created successfully');
      }
      setShowProjectForm(false);
      setEditingProject(null);
      setProjectFormData({ title: '', description: '', status: 'planning', startDate: '', endDate: '' });
    } catch (err) {
      console.error('Failed to save project:', err);
      toast.error(err.message || 'Failed to save project');
    }
  };

  const handleDeleteProject = async (project) => {
    if (!window.confirm(`Delete project "${project.title}"? This cannot be undone.`)) return;
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    try {
      await apiService.deleteClubProject(clubId, project._id || project.id);
      setClubProjects(prev => prev.filter(p => (p._id || p.id) !== (project._id || project.id)));
      if (selectedProject && (selectedProject._id || selectedProject.id) === (project._id || project.id)) setSelectedProject(null);
      toast.success('Project deleted');
    } catch (err) {
      console.error('Failed to delete project:', err);
      toast.error(err.message || 'Failed to delete project');
    }
  };

  const openProjectForm = (project = null) => {
    setEditingProject(project);
    setProjectFormData(project
      ? { title: project.title || '', description: project.description || '', status: project.status || 'planning', startDate: project.startDate ? project.startDate.slice(0, 10) : '', endDate: project.endDate ? project.endDate.slice(0, 10) : '' }
      : { title: '', description: '', status: 'planning', startDate: '', endDate: '' }
    );
    setShowProjectForm(true);
  };

  // Handover API Logic (Phase 3)
  const fetchClubHandovers = async (clubId) => {
    if (!clubId) return;
    setHandoversLoading(true);
    try {
      const resp = await apiService.getClubHandovers(clubId);
      setClubHandovers(Array.isArray(resp.handovers) ? resp.handovers : []);
    } catch (err) {
      console.error('Failed to fetch handovers:', err);
      setClubHandovers([]);
    } finally {
      setHandoversLoading(false);
    }
  };

  const handleSaveHandover = async (e) => {
    e.preventDefault();
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    try {
      if (editingHandover) {
        const updated = await apiService.updateHandover(editingHandover._id, handoverFormData);
        setClubHandovers(prev => prev.map(h => h._id === updated.handover._id ? updated.handover : h));
        toast.success('Handover updated successfully');
      } else {
        const created = await apiService.createHandover(clubId, handoverFormData);
        setClubHandovers(prev => [created.handover, ...prev]);
        toast.success('Handover draft created successfully');
      }
      setShowHandoverForm(false);
      setEditingHandover(null);
      setHandoverFormData({ termYear: '', achievements: '', challenges: '', lessonsLearned: '', recommendations: '', pendingDeadlines: '', keyRelationships: '' });
    } catch (err) {
      console.error('Failed to save handover:', err);
      toast.error(err.message || 'Failed to save handover');
    }
  };

  const handleSubmitHandover = async (id) => {
    if (!window.confirm('Are you sure you want to submit this handover? It cannot be edited after submission.')) return;
    try {
      const resp = await apiService.submitHandover(id);
      setClubHandovers(prev => prev.map(h => h._id === id ? resp.handover : h));
      toast.success('Handover submitted successfully');
    } catch (err) {
      console.error('Failed to submit handover:', err);
      toast.error(err.message || 'Failed to submit handover');
    }
  };

  const handleAcceptHandover = async (id) => {
    if (!window.confirm('Are you sure you want to formally accept this handover?')) return;
    try {
      const resp = await apiService.acceptHandover(id);
      setClubHandovers(prev => prev.map(h => h._id === id ? resp.handover : h));
      toast.success('Handover accepted successfully');
    } catch (err) {
      console.error('Failed to accept handover:', err);
      toast.error(err.message || 'Failed to accept handover');
    }
  };

  // Renewal API Logic (Phase 4)
  const fetchClubRenewals = async (clubId) => {
    if (!clubId) return;
    setRenewalsLoading(true);
    try {
      const resp = await apiService.getClubRenewals(clubId);
      setClubRenewals(Array.isArray(resp.renewals) ? resp.renewals : []);
    } catch (err) {
      console.error('Failed to fetch renewals:', err);
      setClubRenewals([]);
    } finally {
      setRenewalsLoading(false);
    }
  };

  const handleSaveRenewal = async (e) => {
    e.preventDefault();
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    try {
      if (editingRenewal) {
        const updated = await apiService.updateRenewal(editingRenewal._id, renewalFormData);
        setClubRenewals(prev => prev.map(r => r._id === updated.renewal._id ? updated.renewal : r));
        toast.success('Renewal draft updated successfully');
      } else {
        const created = await apiService.createRenewal(clubId, renewalFormData);
        setClubRenewals(prev => [created.renewal, ...prev]);
        toast.success('Renewal draft created successfully');
      }
      setShowRenewalForm(false);
      setEditingRenewal(null);
      setRenewalFormData({ academicYear: '', operatingIntent: false, presidentConfirmation: false, notes: '' });
    } catch (err) {
      console.error('Failed to save renewal:', err);
      toast.error(err.message || 'Failed to save renewal draft');
    }
  };

  const handleSubmitRenewal = async (id) => {
    if (!window.confirm('Are you sure you want to submit this renewal?')) return;
    try {
      const resp = await apiService.submitRenewal(id);
      setClubRenewals(prev => prev.map(r => r._id === id ? resp.renewal : r));
      toast.success('Renewal submitted successfully');
    } catch (err) {
      console.error('Failed to submit renewal:', err);
      toast.error(err.message || 'Failed to submit renewal');
    }
  };

  const handleApproveRenewal = async (id) => {
    if (!window.confirm('Approve this renewal?')) return;
    try {
      const resp = await apiService.approveRenewal(id);
      setClubRenewals(prev => prev.map(r => r._id === id ? resp.renewal : r));
      toast.success('Renewal approved successfully');
    } catch (err) {
      console.error('Failed to approve renewal:', err);
      toast.error(err.message || 'Failed to approve renewal');
    }
  };

  const handleReturnRenewal = async (id) => {
    const feedback = window.prompt("Reason for return:");
    if (feedback === null) return;
    try {
      const resp = await apiService.returnRenewal(id, feedback);
      setClubRenewals(prev => prev.map(r => r._id === id ? resp.renewal : r));
      toast.success('Renewal returned successfully');
    } catch (err) {
      console.error('Failed to return renewal:', err);
      toast.error(err.message || 'Failed to return renewal');
    }
  };

  // Tasks API Logic (Phase 1B-2)
  const fetchProjectTasks = async (projectId) => {
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    if (!clubId || !projectId) return;
    setTasksLoading(true);
    try {
      const tasks = await apiService.getProjectTasks(clubId, projectId);
      setProjectTasks(Array.isArray(tasks) ? tasks : []);
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
      setProjectTasks([]);
    } finally {
      setTasksLoading(false);
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!taskFormData.title.trim()) { toast.error('Task title is required'); return; }
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    const projectId = selectedProject?._id || selectedProject?.id;
    if (!clubId || !projectId) return;

    try {
      if (editingTask) {
        const updated = await apiService.updateProjectTask(clubId, projectId, editingTask._id || editingTask.id, taskFormData);
        setProjectTasks(prev => prev.map(t => (t._id || t.id) === (updated._id || updated.id) ? updated : t));
        toast.success('Task updated successfully');
      } else {
        const created = await apiService.createProjectTask(clubId, projectId, taskFormData);
        setProjectTasks(prev => [created, ...prev]);
        toast.success('Task created successfully');
      }
      setShowTaskForm(false);
      setEditingTask(null);
      setTaskFormData({ title: '', description: '', status: 'todo', priority: 'medium', assignee: '', dueDate: '' });
    } catch (err) {
      console.error('Failed to save task:', err);
      toast.error(err.message || 'Failed to save task');
    }
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`Delete task "${task.title}"? This cannot be undone.`)) return;
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    const projectId = selectedProject?._id || selectedProject?.id;
    try {
      await apiService.deleteProjectTask(clubId, projectId, task._id || task.id);
      setProjectTasks(prev => prev.filter(t => (t._id || t.id) !== (task._id || task.id)));
      toast.success('Task deleted');
    } catch (err) {
      console.error('Failed to delete task:', err);
      toast.error(err.message || 'Failed to delete task');
    }
  };
  
  const handleUpdateTaskStatus = async (task, newStatus) => {
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    const projectId = selectedProject?._id || selectedProject?.id;
    try {
      setProjectTasks(prev => prev.map(t => (t._id || t.id) === (task._id || task.id) ? { ...t, status: newStatus } : t));
      const updated = await apiService.updateProjectTask(clubId, projectId, task._id || task.id, { status: newStatus });
      setProjectTasks(prev => prev.map(t => (t._id || t.id) === (updated._id || updated.id) ? updated : t));
      toast.success(`Task marked as ${newStatus.replace('_', ' ')}`);
    } catch (err) {
      console.error('Failed to update task status:', err);
      toast.error(err.message || 'Failed to update task status');
      fetchProjectTasks(projectId);
    }
  };

  const openTaskForm = (task = null) => {
    setEditingTask(task);
    setTaskFormData(task
      ? { 
          title: task.title || '', 
          description: task.description || '', 
          status: task.status || 'todo', 
          priority: task.priority || 'medium',
          assignee: task.assignee?._id || task.assignee?.id || task.assignee || '',
          dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '' 
        }
      : { title: '', description: '', status: 'todo', priority: 'medium', assignee: '', dueDate: '' }
    );
    setShowTaskForm(true);
  };

  // Announcements API Logic (Phase 1B-3)
  const fetchClubAnnouncements = async (clubId) => {
    if (!clubId) return;
    setAnnouncementsLoading(true);
    try {
      const res = await apiService.getClubAnnouncements(clubId);
      setClubAnnouncements(res.announcements || []);
    } catch (err) {
      console.error('Failed to fetch announcements:', err);
      setClubAnnouncements([]);
    } finally {
      setAnnouncementsLoading(false);
    }
  };

  const handleSaveAnnouncement = async (e) => {
    e.preventDefault();
    if (!announcementFormData.title.trim() || !announcementFormData.content.trim()) {
      toast.error('Title and content are required');
      return;
    }
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    if (!clubId) return;

    try {
      if (editingAnnouncement) {
        const updated = await apiService.updateClubAnnouncement(clubId, editingAnnouncement._id, announcementFormData);
        setClubAnnouncements(prev => prev.map(a => a._id === updated.announcement._id ? { ...a, ...updated.announcement } : a));
        toast.success('Announcement updated');
      } else {
        const created = await apiService.createClubAnnouncement(clubId, announcementFormData);
        setClubAnnouncements(prev => [created.announcement, ...prev]);
        toast.success('Announcement posted');
      }
      setShowAnnouncementForm(false);
      setEditingAnnouncement(null);
      setAnnouncementFormData({ 
        title: '', content: '', type: 'GENERAL', audienceType: 'ALL_MEMBERS', 
        relatedEvent: '', relatedProject: '', relatedTask: '', 
        requiresAcknowledgement: false, deadline: '' 
      });
    } catch (err) {
      console.error('Failed to save announcement:', err);
      toast.error(err.message || 'Failed to save announcement');
    }
  };

  const handleAcknowledgeAnnouncement = async (announcementId) => {
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    if (!clubId) return;
    try {
      await apiService.acknowledgeAnnouncement(clubId, announcementId);
      setClubAnnouncements(prev => prev.map(a => {
        if (a._id === announcementId) {
          return { ...a, hasAcknowledged: true, acknowledgementCount: (a.acknowledgementCount || 0) + 1 };
        }
        return a;
      }));
      toast.success('Announcement acknowledged');
    } catch (err) {
      console.error('Failed to acknowledge announcement:', err);
      toast.error(err.message || 'Failed to acknowledge announcement');
    }
  };

  const handleDeleteAnnouncement = async (announcement) => {
    if (!window.confirm(`Delete announcement "${announcement.title}"?`)) return;
    const clubId = selectedClubDetails?._id || selectedClubDetails?.id;
    try {
      await apiService.deleteClubAnnouncement(clubId, announcement._id);
      setClubAnnouncements(prev => prev.filter(a => a._id !== announcement._id));
      toast.success('Announcement deleted');
    } catch (err) {
      console.error('Failed to delete announcement:', err);
      toast.error(err.message || 'Failed to delete announcement');
    }
  };

  const openAnnouncementForm = (announcement = null) => {
    setEditingAnnouncement(announcement);
    setAnnouncementFormData(announcement 
      ? { title: announcement.title, content: announcement.content }
      : { title: '', content: '' }
    );
    setShowAnnouncementForm(true);
  };

  // Reports API Logic
  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportFormData.title || !reportFormData.description || !reportFormData.date) {
      toast.error("Please fill all required report fields");
      return;
    }
    try {
      const clubId = selectedClubDetails?._id || selectedClubDetails?.id || selectedClub?._id || selectedClub?.id;

      const formData = new FormData();
      formData.append('title', reportFormData.title);
      formData.append('description', reportFormData.description);
      formData.append('date', reportFormData.date);
      formData.append('reportType', reportFormData.reportType);
      if (reportFormData.documentUrl) formData.append('documentUrl', reportFormData.documentUrl);
      if (reportFormData.file) formData.append('file', reportFormData.file);

      // Bypass Vite Proxy explicitly for multipart/form-data to prevent Boundary stream corruption!
      const explicitHostUrl = `http://${window.location.hostname}:5000/api`;
      const targetUrl = apiService.baseURL.startsWith('http') ? apiService.baseURL : explicitHostUrl;

      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const response = await fetch(`${targetUrl}/reports/club/${clubId}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'bypass-tunnel-reminder': 'true'
        },
        body: formData
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || "Failed to submit report");
      }

      toast.success("Report submitted successfully");
      setShowReportModal(false);
      setReportFormData({
        title: "",
        description: "",
        date: new Date().toISOString().split('T')[0],
        documentUrl: "",
        file: null,
        reportType: "ACTIVITY"
      });
    } catch (error) {
      console.error("Failed to submit report:", error);
      toast.error(error.message || "Failed to submit report");
    }
  };

  const fetchClubReports = async (clubId) => {
    try {
      const reports = await apiService.getClubReports(clubId);
      setClubReports(reports || []);
      setSelectedClub(clubs.find(c => (c._id || c.id) === clubId));
      setShowClubReports(true);
    } catch (error) {
      console.error("Failed to fetch club reports:", error);
      toast.error("Failed to load reports");
      setClubReports([]);
    }
  };

  const fetchPendingReports = async () => {
    try {
      const reports = await apiService.getPendingReports();
      setPendingReports(reports || []);
      setShowPendingReports(true);
    } catch (error) {
      console.warn("Gracefully caught reports fetch failure:", error?.message || error);
      setPendingReports([]);
    }
  };

  const fetchManagerPendingReports = async (clubId, silentRefresh = false) => {
    // Guard: never fire the request with an undefined, invalid, or fallback clubId
    if (!clubId || clubId === 'undefined' || (typeof clubId === 'string' && clubId.startsWith('fallback-'))) {
      setManagerPendingReports([]);
      return;
    }
    try {
      const reports = await apiService.getPendingManagerReports(clubId);
      setManagerPendingReports(reports || []);
      if (!silentRefresh) setShowManagerPendingReports(true);
    } catch (error) {
      console.warn("Manager reports fetch skipped or backend offline:", error?.message || error);
      setManagerPendingReports([]);
    }
  };

  const handleReviewReport = async (status) => {
    try {
      if (status === 'PUBLISHED' || status === 'APPROVED') {
        await apiService.approveReport(selectedReport._id, { feedback: reportFeedback });
      } else if (status === 'RETURNED') {
        await apiService.returnReport(selectedReport._id, { feedback: reportFeedback });
      } else {
        await apiService.reviewReport(selectedReport._id, { status, feedback: reportFeedback });
      }
      toast.success(`Report ${status.toLowerCase()} successfully!`);
      setShowReportReviewModal(false);
      setSelectedReport(null);
      setReportFeedback("");
      if (showManagerPendingReports && selectedClubDetails) {
        fetchManagerPendingReports(selectedClubDetails._id || selectedClubDetails.id);
      } else {
        fetchPendingReports();
      }
    } catch (error) {
      console.error("Failed to review report:", error);
      toast.error(error.message || "Failed to review report");
    }
  };

  // Messaging Logic
  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!askContent.trim()) return toast.error("Question cannot be empty");
    try {
      await apiService.submitClubMessage(selectedClub._id || selectedClub.id, askContent);
      toast.success("Question sent to the Club Representative!");
      setShowAskModal(false);
      setAskContent("");
    } catch (error) {
      console.error("Failed to send message:", error);
      toast.error(error.message || "Failed to send message");
    }
  };

  const fetchInbox = async (clubId) => {
    try {
      const messages = await apiService.getClubInbox(clubId);
      setInboxMessages(messages || []);
      setSelectedClubDetails(clubs.find(c => (c._id || c.id) === clubId));
      setShowInboxModal(true);
    } catch (error) {
      console.error("Failed to fetch inbox:", error);
      toast.error("Failed to load inbox");
      setInboxMessages([]);
    }
  };

  const handleReplyToMessage = async (msgId) => {
    if (!replyContent.trim()) return toast.error("Reply cannot be empty");
    try {
      await apiService.replyToClubMessage(msgId, replyContent);
      toast.success("Reply sent!");
      setReplyingTo(null);
      setReplyContent("");
      // Refresh inbox
      const messages = await apiService.getClubInbox(selectedClubDetails._id || selectedClubDetails.id);
      setInboxMessages(messages || []);
    } catch (error) {
      console.error("Failed to reply:", error);
      toast.error(error.message || "Failed to send reply");
    }
  };

  const fetchJoinRequests = async (clubId) => {
    try {
      const response = await apiService.getClubJoinRequests(clubId);
      setJoinRequests(response.requests || []);
      setSelectedClub(clubs.find(c => (c._id || c.id) === clubId));
      setShowJoinRequests(true);
    } catch (error) {
      console.error("Failed to fetch join requests:", error);
      toast.error("Failed to fetch join requests");
      setJoinRequests([]);
    }
  };

  const toggleMemberPanel = async (clubId) => {
    if (expandedClubId === clubId) {
      setExpandedClubId(null);
      return;
    }
    setExpandedClubId(clubId);
    if (expandedClubData[clubId]) return; // already cached
    try {
      const detailed = await apiService.getClub(clubId);
      setExpandedClubData(prev => ({ ...prev, [clubId]: detailed }));
    } catch (err) {
      console.error('Failed to load club details:', err);
      toast.error('Failed to load member list');
      setExpandedClubId(null);
    }
  };

  const handleToggleApproval = async (clubId, currentRequireApproval) => {
    try {
      const targetState = currentRequireApproval === false ? true : false;
      const res = await apiService.toggleClubApproval(clubId, targetState);
      toast.success(res.message || "Approval setting updated");
      
      // Update clubs list
      setClubs(prev => prev.map(c => {
        if ((c._id || c.id) === clubId) {
          return { ...c, requireApproval: res.requireApproval };
        }
        return c;
      }));

      // Update selectedClub
      if (selectedClub && (selectedClub._id === clubId || selectedClub.id === clubId)) {
        setSelectedClub(prev => ({ ...prev, requireApproval: res.requireApproval }));
      }

      // Update selectedClubDetails if open
      if (selectedClubDetails && (selectedClubDetails._id === clubId || selectedClubDetails.id === clubId)) {
        setSelectedClubDetails(prev => ({ ...prev, requireApproval: res.requireApproval }));
      }
    } catch (error) {
      console.error("Failed to toggle approval requirement:", error);
      toast.error(error.message || "Failed to update approval requirement");
    }
  };

  const handleApproveRequest = async (clubId, memberId) => {
    try {
      await apiService.approveClubMember(clubId, memberId);
      toast.success("Member approved successfully!");
      await fetchJoinRequests(clubId);
      await fetchClubs(); // Refresh clubs to update member count
      
      // Instantly update the currently viewed club details modal
      if (selectedClubDetails && (selectedClubDetails._id === clubId || selectedClubDetails.id === clubId)) {
        const updatedClub = await apiService.getClub(clubId);
        setSelectedClubDetails(updatedClub);
      }
    } catch (error) {
      console.error("Failed to approve member:", error);
      toast.error(error.message || "Failed to approve member");
    }
  };

  const handleRejectRequest = async (clubId, memberId) => {
    try {
      await apiService.rejectClubMember(clubId, memberId);
      toast.success("Member rejected successfully!");
      await fetchJoinRequests(clubId);
      
      // Instantly update the currently viewed club details modal
      if (selectedClubDetails && (selectedClubDetails._id === clubId || selectedClubDetails.id === clubId)) {
        const updatedClub = await apiService.getClub(clubId);
        setSelectedClubDetails(updatedClub);
      }
    } catch (error) {
      console.error("Failed to reject member:", error);
      toast.error(error.message || "Failed to reject member");
    }
  };

  const handleSearchUsersForAssign = () => {
    if (!selectedClubDetails || !Array.isArray(selectedClubDetails.members)) {
      setSearchedUsers([]);
      return;
    }

    // Only allow assigning from approved members
    const approvedMembers = selectedClubDetails.members.filter(m => m.status === 'approved' && m.user);

    if (!assignUserSearchTerm.trim()) {
      setSearchedUsers(approvedMembers.map(m => m.user));
      return;
    }

    const term = assignUserSearchTerm.toLowerCase();
    const filtered = approvedMembers.filter(m => 
      m?.user?.name?.toLowerCase().includes(term) || 
      m?.user?.username?.toLowerCase().includes(term) ||
      m?.fullName?.toLowerCase().includes(term) ||
      m?.username?.toLowerCase().includes(term)
    );

    setSearchedUsers(filtered?.map(m => m?.user) || []);
  };

  const handleAssignManager = async (userId) => {
    try {
      if (!selectedClubDetails) return;
      const clubId = selectedClubDetails._id || selectedClubDetails.id;
      await apiService.assignClubLeader(clubId, userId);
      toast.success("Representative changed successfully!");
      setShowAssignManagerModal(false);
      // Refresh club details
      const updatedClub = await apiService.getClub(clubId);
      setSelectedClubDetails(updatedClub);
      setSelectedClub(updatedClub);
      await fetchClubs();
    } catch (error) {
      console.error("Failed to assign manager:", error);
      toast.error(error.message || "Failed to assign manager");
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast.error("Image size must be less than 5MB");
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        setNewClub({
          ...newClub,
          imageFile: file,
          imagePreview: e.target.result
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditClub = (club) => {
    setNewClub({
      name: club.name,
      category: club.category,
      campus: club.campus || "Main Campus",
      description: club.description,
      imageFile: null,
      imagePreview: club.image,
      contactEmail: club.contactEmail || "",
      contactPhone: club.contactPhone || "",
      website: club.website || "",
      officeLocation: club.officeLocation || "",
      meetingSchedule: club.meetingSchedule || "",
      requirements: club.requirements || "",
      requireApproval: club.requireApproval !== false,
    });
    setEditingClubId(club._id || club.id);
    setIsEditing(true);
    setShowNewClubForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateClub = async (e) => {
    e.preventDefault();

    if (!user?.isAdmin && !isCampusAdmin && user?.role !== 'president' && !isEditing) {
      toast.error("You do not have permission to create clubs");
      return;
    }

    if (!newClub.name.trim() || !newClub.description.trim()) {
      toast.error("Club name and description are required");
      return;
    }

    try {
      const clubData = {
        name: newClub.name.trim(),
        description: newClub.description.trim(),
        category: newClub.category,
        campus: isCampusAdmin ? user.managedCampus : (newClub.campus || "Main Campus"),
        founded: new Date().getFullYear().toString(),
        image: newClub.imagePreview || "",
        contactEmail: newClub.contactEmail.trim(),
        contactPhone: newClub.contactPhone.trim(),
        website: newClub.website.trim(),
        officeLocation: newClub.officeLocation.trim(),
        meetingSchedule: newClub.meetingSchedule.trim(),
        requirements: newClub.requirements.trim(),
        requireApproval: newClub.requireApproval !== false,
      };

      if (isEditing) {
        console.log('Updating club:', editingClubId, clubData);
        await apiService.updateClub(editingClubId, clubData);
        toast.success("Club updated successfully!");
      } else {
        console.log('Creating club with data:', clubData);
        await apiService.createClub(clubData);
        toast.success("Club created successfully!");
      }

      await fetchClubs(); // Refresh the clubs list

      // Reset form
      setNewClub({
        name: "",
        category: "Academic",
        campus: "Main Campus",
        description: "",
        imageFile: null,
        imagePreview: "",
        contactEmail: "",
        contactPhone: "",
        website: "",
        officeLocation: "",
        meetingSchedule: "",
        requirements: "",
        requireApproval: true,
      });
      setIsEditing(false);
      setEditingClubId(null);
      setShowNewClubForm(false);
    } catch (error) {
      console.error("Failed to create club:", error);
      toast.error(error.message || "Failed to create club");
    }
  };

  const handleViewMembers = async (club) => {
    const canManage = isAuthorizedClubManager(club, user) || isCoordinator;
    if (!canManage) {
      toast.error("Only administrators, coordinators, or club leaders of this club can manage members");
      return;
    }
    const clubId = club._id || club.id;
    navigate(`/clubs/${clubId}/manage`);
  };

  const handleRestrictMember = async (clubId, memberId, currentStatus, memberName) => {
    const userId = user?._id || user?.id;
    const isLeader = userId && (String(selectedClubDetails?.leadership?.president?._id || selectedClubDetails?.leadership?.president) === String(userId));
    
    if (!user?.isAdmin && !isCoordinator && !isLeader) {
      toast.error("Access Denied: Insufficient permissions");
      return;
    }

    const newStatus = currentStatus === 'restricted' ? 'approved' : 'restricted';
    
    if (newStatus === 'restricted') {
      setSelectedMemberForAction({ clubId, memberId, name: memberName });
      setRestrictionReason("");
      setShowRestrictionModal(true);
      setActiveDropdownId(null);
    } else {
      // Unrestricting — instant local state mutation first, then API call
      if (!confirm(`Are you sure you want to restore access for ${memberName}?`)) return;

      // 1. Immediately update the badge in the UI (optimistic update)
      setSelectedClubDetails(prev => ({
        ...prev,
        members: prev.members.map(m =>
          m._id === memberId ? { ...m, status: 'approved' } : m
        )
      }));
      setActiveDropdownId(null);

      try {
        await apiService.restrictClubMember(clubId, memberId, 'approved', "Restored by administrator");
        toast.success("Access restored successfully!");
        // NOTE: No background sync here — optimistic state is source of truth.
        // The badge is already gone. A sync would risk re-adding 'restricted' if server is slow.
      } catch (error) {
        // Roll back the optimistic update on failure
        setSelectedClubDetails(prev => ({
          ...prev,
          members: prev.members.map(m =>
            m._id === memberId ? { ...m, status: 'restricted' } : m
          )
        }));
        toast.error("Failed to restore access");
      }
    }
  };

  const submitRestriction = async () => {
    if (!restrictionReason.trim()) {
      toast.error("Please provide a reason for restriction");
      return;
    }

    const { clubId, memberId } = selectedMemberForAction;

    // 1. Immediately update the badge in the UI (optimistic update)
    setSelectedClubDetails(prev => ({
      ...prev,
      members: prev.members.map(m =>
        m._id === memberId ? { ...m, status: 'restricted' } : m
      )
    }));
    setShowRestrictionModal(false);

    try {
      await apiService.restrictClubMember(clubId, memberId, 'restricted', restrictionReason);
      toast.success("Member restricted! They will be kicked out on their next request.");
      // NOTE: No background sync — optimistic badge is already showing correctly.
    } catch (error) {
      // Roll back the optimistic update on failure
      setSelectedClubDetails(prev => ({
        ...prev,
        members: prev.members.map(m =>
          m._id === memberId ? { ...m, status: 'approved' } : m
        )
      }));
      console.error("Restriction failed:", error);
      toast.error(error.response?.data?.message || "Failed to restrict member");
    }
  };

  const handleRemoveMember = async (clubId, memberId, memberName) => {
    const userId = user?._id || user?.id;
    const isLeader = userId && (String(selectedClubDetails?.leadership?.president?._id || selectedClubDetails?.leadership?.president) === String(userId));

    if (!user?.isAdmin && !isCoordinator && !isLeader) {
      toast.error("Access Denied: Insufficient permissions");
      return;
    }

    if (!confirm(`CRITICAL: Are you sure you want to PERMANENTLY DELETE ${memberName}'s account? This action is irreversible.`)) {
      return;
    }

    try {
      // 1. Immediately remove the row from the UI (optimistic update)
      setSelectedClubDetails(prev => ({
        ...prev,
        members: prev.members.filter(m => m._id !== memberId)
      }));
      setActiveDropdownId(null);

      await apiService.removeClubMember(clubId, memberId);
      toast.success("User permanently deleted!");
      // Background sync
      fetchClubs();
      apiService.getClub(clubId).then(updated => setSelectedClubDetails(updated)).catch(() => {});
    } catch (error) {
      console.error("Failed to remove member:", error);
      toast.error(error.response?.data?.message || "Failed to remove member");
      // Re-fetch to restore accurate state
      apiService.getClub(clubId).then(updated => setSelectedClubDetails(updated)).catch(() => {});
    }
  };

  const handleDeleteClub = async (clubId) => {
    if (!user?.isAdmin && user?.role !== "president") {
      toast.error("You do not have permission to delete clubs");
      return;
    }

    if (!confirm("Are you sure you want to permanently delete this club?")) {
      return;
    }

    // Instant optimistic state cleanup across carousel & grid
    setClubs(prev => prev.filter(c => String(c._id || c.id) !== String(clubId)));
    if (String(selectedClubDetails?._id || selectedClubDetails?.id) === String(clubId)) {
      setSelectedClubDetails(null);
    }
    if (String(selectedClub?._id || selectedClub?.id) === String(clubId)) {
      setSelectedClub(null);
    }
    if (String(expandedClubId) === String(clubId)) {
      setExpandedClubId(null);
    }

    try {
      await apiService.deleteClub(clubId);
      toast.success("Club deleted successfully!");
      // Broadcast global event to synchronize Dashboard, Admin, and Explorer views
      window.dispatchEvent(new CustomEvent("club-deleted", { detail: { clubId } }));
      // Background sync to confirm server state
      fetchClubs();
    } catch (error) {
      console.error("Failed to delete club:", error);
      toast.error(error.message || "Failed to delete club");
      // Restore clubs list on failure
      fetchClubs();
    }
  };

  const getClubImage = (club) => {
    if (club.image && club.image.trim().length > 0) return club.image;

    // Try exact match
    if (DEFAULT_LOGOS[club.name]) return DEFAULT_LOGOS[club.name];
    
    // Try fuzzy match
    const nameLower = club?.name?.toLowerCase() || "";
    for (const [key, logo] of Object.entries(DEFAULT_LOGOS)) {
       if (nameLower.includes(key.toLowerCase())) return logo;
    }

    // Final fallback to public image from the project root
    return "/images/dblogo.png";
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <ClubDirectory
        clubs={clubs}
        loading={loading}
        error={directoryError}
        onRetry={fetchClubs}
        user={user}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedCampus={selectedCampus}
        onCampusChange={setSelectedCampus}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onOpenNewProposal={() => setShowNewProposalModal(true)}
        onOpenProposalLookup={() => {
          setInitialLookupReferenceId("");
          setShowStatusLookupModal(true);
        }}
        showAdminControls={Boolean(user && ((user.isAdmin && !isAcademicAdmin) || isCoordinator))}
        pendingProposalsCount={pendingProposalsCount}
        onOpenCreateClub={() => {
          if (showNewClubForm && isEditing) {
            setIsEditing(false);
            setEditingClubId(null);
          }
          setShowNewClubForm(!showNewClubForm);
        }}
        onOpenAdminProposals={() => setShowAdminProposalsModal(true)}
        onOpenAdminReports={fetchPendingReports}
      />

      <div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        {/* Admin Create / Edit Club Form (Collapsible, hidden from ordinary students) */}
        {((user?.isAdmin && !isAcademicAdmin) || isCampusAdmin || isEditing) && showNewClubForm && (
          <div className="mb-8 bg-white rounded-xl p-6 border border-slate-200 shadow-xs">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold text-gray-900">
                {isEditing ? "Edit Club" : "Create New Club"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setEditingClubId(null);
                  setShowNewClubForm(false);
                }}
                className="text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            {showNewClubForm && (
              <form onSubmit={handleCreateClub} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Club Name *
                    </label>
                    <input
                      type="text"
                      value={newClub.name}
                      onChange={(e) =>
                        setNewClub({ ...newClub, name: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter club name"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Category *
                    </label>
                    <select
                      value={newClub.category}
                      onChange={(e) =>
                        setNewClub({ ...newClub, category: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                      {CLUB_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Campus
                    </label>
                    <select
                      value={isCampusAdmin ? user.managedCampus : (newClub.campus || "Main Campus")}
                      disabled={isCampusAdmin}
                      onChange={(e) =>
                        setNewClub({ ...newClub, campus: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-600">
                      {CLUB_CAMPUSES.map((campusName) => (
                        <option key={campusName} value={campusName}>
                          {campusName}
                        </option>
                      ))}
                    </select>
                    {isCampusAdmin && (
                      <p className="text-xs text-slate-500 mt-1">
                        Scoped to {user.managedCampus}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description *
                  </label>
                  <textarea
                    value={newClub.description}
                    onChange={(e) =>
                      setNewClub({ ...newClub, description: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows="3"
                    placeholder="Describe the club's purpose and activities"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={newClub.contactEmail}
                      onChange={(e) =>
                        setNewClub({ ...newClub, contactEmail: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="club@dbu.edu.et"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={newClub.contactPhone}
                      onChange={(e) =>
                        setNewClub({ ...newClub, contactPhone: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="+251-xxx-xxx-xxx"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Office Location
                    </label>
                    <input
                      type="text"
                      value={newClub.officeLocation}
                      onChange={(e) =>
                        setNewClub({ ...newClub, officeLocation: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="Building and room number"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Website URL (optional)
                    </label>
                    <input
                      type="url"
                      value={newClub.website}
                      onChange={(e) =>
                        setNewClub({ ...newClub, website: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="https://example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Meeting Schedule
                  </label>
                  <input
                    type="text"
                    value={newClub.meetingSchedule}
                    onChange={(e) =>
                      setNewClub({ ...newClub, meetingSchedule: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Every Friday at 3:00 PM"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Membership Requirements
                  </label>
                  <textarea
                    value={newClub.requirements}
                    onChange={(e) =>
                      setNewClub({ ...newClub, requirements: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows="2"
                    placeholder="Any specific requirements for joining"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Club Image (Optional)
                  </label>
                  <div className="space-y-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {newClub.imagePreview && (
                      <div className="mt-2">
                        <img
                          src={newClub.imagePreview}
                          alt="Preview"
                          className="w-32 h-32 object-cover rounded-lg border border-gray-300"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newClub.requireApproval !== false}
                      onChange={(e) => setNewClub({ ...newClub, requireApproval: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                    />
                    <div>
                      <span className="text-sm font-semibold text-gray-900">Require Leader Approval for Joining</span>
                      <p className="text-xs text-gray-500">When unchecked, new applicants will automatically be approved as full club members immediately upon joining.</p>
                    </div>
                  </label>
                </div>

                <div className="flex gap-4">
                  <button
                    type="submit"
                    className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition-colors">
                    {isEditing ? "Update Club" : "Create Club"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewClubForm(false)}
                    className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-colors">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Join Club Modal (Standard Clubs Only - Direct Application) */}
        {showJoinModal && selectedClub && !isRotaractClub(selectedClub) && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-100 flex flex-col">
              {/* Modal Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 flex items-start justify-between bg-gradient-to-r from-blue-700 to-indigo-800 text-white rounded-t-2xl">
                <div>
                  <span className="inline-block bg-white/20 text-blue-100 text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider mb-1.5">
                    Membership Application
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold">
                    Join {selectedClub.name}
                  </h2>
                  <p className="text-xs text-blue-100 mt-1">
                    Fill in your student details below to apply for membership.
                  </p>
                </div>
                <button
                  onClick={() => setShowJoinModal(false)}
                  className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-white/10 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSubmitJoinRequest} className="p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Full Name */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={joinFormData.fullName}
                      onChange={(e) => setJoinFormData({ ...joinFormData, fullName: e.target.value })}
                      placeholder="e.g. Abebe Bikila"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                    />
                  </div>

                  {/* Student ID */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Student ID Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={joinFormData.studentId}
                      onChange={(e) => setJoinFormData({ ...joinFormData, studentId: e.target.value })}
                      placeholder="e.g. DBU/1234/14"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition font-mono"
                    />
                  </div>

                  {/* Academic Year */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Academic Year <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={joinFormData.year}
                      onChange={(e) => setJoinFormData({ ...joinFormData, year: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition bg-white">
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="5th Year">5th Year</option>
                      <option value="Postgraduate">Postgraduate</option>
                    </select>
                  </div>

                  {/* Department */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Department / Field <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={joinFormData.department}
                      onChange={(e) => setJoinFormData({ ...joinFormData, department: e.target.value })}
                      placeholder="e.g. Computer Science"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                    />
                  </div>

                  {/* Phone or Email */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Phone Number or Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={joinFormData.contact}
                      onChange={(e) => setJoinFormData({ ...joinFormData, contact: e.target.value })}
                      placeholder="e.g. 0911234567 or email"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                    />
                  </div>
                </div>

                {/* Why join / background */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Why do you want to join this club? <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    value={joinFormData.background}
                    onChange={(e) =>
                      setJoinFormData({ ...joinFormData, background: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                    rows="3"
                    placeholder="Briefly describe your motivation, relevant skills, or interests..."
                  />
                </div>

                {/* Helper notice */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs text-slate-600 flex items-center gap-2">
                  <span className="text-base">📌</span>
                  <span>
                    Your application will be sent directly to <strong>{selectedClub.name}</strong> leadership for review.
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowJoinModal(false)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl transition text-sm">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingJoin}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-xl shadow-md transition text-sm flex items-center justify-center gap-2">
                    {submittingJoin ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <span>Submit Application</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Rotaract 19-Question Recruitment Modal */}
        <RotaractRecruitmentModal
          isOpen={showRotaractModal}
          onClose={() => setShowRotaractModal(false)}
          onSubmit={handleSubmitRotaractApplication}
          user={user}
          clubName={selectedClub?.name}
          submitting={submittingRotaract}
        />

        {/* Rotaract 19-Question Application Details & Verification Modal */}
        <RotaractApplicationDetailsModal
          isOpen={Boolean(viewingApplication)}
          onClose={() => setViewingApplication(null)}
          request={viewingApplication}
          clubName={selectedClub?.name}
          onApprove={(memberId) => handleApproveRequest(selectedClub?._id || selectedClub?.id, memberId)}
          onReject={(memberId) => handleRejectRequest(selectedClub?._id || selectedClub?.id, memberId)}
          canManage={Boolean(user?.isAdmin || isCoordinator || (String(selectedClub?._id || selectedClub?.id) && String(selectedClub?.leadership?.president?._id || selectedClub?.leadership?.president) === String(user?._id || user?.id)))}
        />

        {/* Submission Success & Optional Account Creation Modal */}
        {submissionSuccess && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-[110] animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-100 text-center">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-1">
                Application Received!
              </h3>
              <p className="text-xs text-slate-600 mb-5 leading-relaxed">
                {submissionSuccess.message}
              </p>

              {/* Summary Card */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 text-left space-y-2 mb-5 text-xs">
                <div className="flex justify-between items-center py-0.5 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Club:</span>
                  <span className="font-bold text-slate-800">{submissionSuccess.clubName}</span>
                </div>
                <div className="flex justify-between items-center py-0.5 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Applicant:</span>
                  <span className="font-semibold text-slate-800">{submissionSuccess.fullName}</span>
                </div>
                <div className="flex justify-between items-center py-0.5 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Student ID:</span>
                  <span className="font-mono font-semibold text-blue-600">{submissionSuccess.studentId}</span>
                </div>
                <div className="flex justify-between items-center py-0.5">
                  <span className="text-slate-500 font-medium">Status:</span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                    ⏳ Pending Review
                  </span>
                </div>
              </div>

              {/* Optional Portal Registration */}
              {!user && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 rounded-xl p-3.5 text-left mb-5">
                  <div className="flex items-start gap-2.5">
                    <span className="text-xl">💡</span>
                    <div>
                      <h4 className="text-xs font-bold text-blue-950 mb-1">
                        Optional: Create Your Student Portal Account
                      </h4>
                      <p className="text-[11px] text-blue-800 leading-relaxed mb-2.5">
                        You can create an account using your student ID anytime to track this application, participate in union elections, and access campus AI services.
                      </p>
                      <button
                        onClick={() => {
                          setSubmissionSuccess(null);
                          navigate(`/register?studentId=${encodeURIComponent(submissionSuccess.studentId)}&name=${encodeURIComponent(submissionSuccess.fullName)}`);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs transition">
                        Create Student Account →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={() => setSubmissionSuccess(null)}
                className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-2.5 px-4 rounded-xl shadow-md transition text-sm">
                Done & Continue Browsing
              </button>
            </div>
          </div>
        )}

        {/* ── New Student Club Proposal Modals ── */}
        <NewClubProposalModal
          isOpen={showNewProposalModal}
          onClose={() => setShowNewProposalModal(false)}
          user={user}
          authLoading={authLoading}
          onLogin={() => {
            setShowNewProposalModal(false);
            navigate("/login");
          }}
          onSubmitted={(details) => {
            setProposalSuccessDetails(details);
            setShowProposalSuccessModal(true);
            if (user && (isCoordinator || user.isAdmin)) {
              setPendingProposalsCount((prev) => prev + 1);
            }
          }}
        />

        <ProposalSuccessModal
          isOpen={showProposalSuccessModal}
          onClose={() => {
            setShowProposalSuccessModal(false);
            setProposalSuccessDetails(null);
          }}
          details={proposalSuccessDetails}
          onCheckStatus={(refId) => {
            setInitialLookupReferenceId(refId);
            setShowStatusLookupModal(true);
          }}
        />

        <ProposalStatusLookupModal
          isOpen={showStatusLookupModal}
          onClose={() => {
            setShowStatusLookupModal(false);
            setInitialLookupReferenceId("");
          }}
          initialReferenceId={initialLookupReferenceId}
        />

        <AdminClubProposalsModal
          isOpen={showAdminProposalsModal}
          onClose={() => setShowAdminProposalsModal(false)}
          user={user}
          onClubCreated={() => {
            fetchClubs();
            setPendingProposalsCount((prev) => Math.max(0, prev - 1));
          }}
        />

        {/* Restriction Reason Modal */}
        {showRestrictionModal && selectedMemberForAction && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[70]">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden"
            >
              <div className="bg-red-600 p-6 text-white text-center">
                <AlertCircle className="w-12 h-12 mx-auto mb-2" />
                <h2 className="text-xl font-bold uppercase tracking-wider">Restrict Student Access</h2>
                <p className="text-red-100 text-sm mt-1">Providing a written reason is mandatory</p>
              </div>
              
              <div className="p-6">
                <div className="mb-6">
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2 tracking-widest">
                    Restricting Access for:
                  </label>
                  <p className="text-lg font-black text-gray-900">{selectedMemberForAction.name}</p>
                </div>

                <div className="mb-6">
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2 tracking-widest">
                    Written Reason
                  </label>
                  <textarea
                    value={restrictionReason}
                    onChange={(e) => setRestrictionReason(e.target.value)}
                    placeholder="e.g. Violation of club funding policies or code of conduct..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all resize-none h-32"
                  ></textarea>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowRestrictionModal(false)}
                    className="flex-1 px-6 py-3 rounded-2xl font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitRestriction}
                    className="flex-1 px-6 py-3 rounded-2xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
                  >
                    Confirm Restriction
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Assign Manager Modal */}
        {showAssignManagerModal && selectedClubDetails && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
            <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-gray-900">
                    Change Representative
                  </h2>
                  <button
                    onClick={() => setShowAssignManagerModal(false)}
                    className="text-gray-400 hover:text-gray-600">
                    ✕
                  </button>
                </div>
                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-4">
                    Search for an approved member to assign as the Club Representative (President) for <strong>{selectedClubDetails.name}</strong>.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Search by name, username..."
                      value={assignUserSearchTerm}
                      onChange={(e) => setAssignUserSearchTerm(e.target.value)}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      onClick={handleSearchUsersForAssign}
                      className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">
                      Search
                    </button>
                  </div>
                </div>

                <div className="space-y-3 max-h-60 overflow-y-auto mt-4">
                  {(searchedUsers || []).length === 0 ? (
                    <p className="text-gray-500 text-center text-sm italic py-4">No users found. Try searching.</p>
                  ) : (
                    (searchedUsers || []).map((u) => (
                      <div key={u._id} className="flex items-center justify-between p-3 border border-gray-100 rounded-lg hover:bg-gray-50">
                        <div>
                          <p className="font-bold text-gray-900 text-sm">{u.name}</p>
                          <p className="text-xs text-gray-500">@{u.username} • {u.department || 'N/A'}</p>
                        </div>
                        <button
                          onClick={() => handleAssignManager(u._id)}
                          className="bg-indigo-100 text-indigo-700 px-3 py-1 text-xs font-bold rounded hover:bg-indigo-200 transition-colors">
                          Assign
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Join Requests Modal */}
        {showJoinRequests && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-gray-900">
                    Join Requests - {selectedClub?.name}
                  </h2>
                  <button
                    onClick={() => setShowJoinRequests(false)}
                    className="text-gray-400 hover:text-gray-600">
                    ✕
                  </button>
                </div>

                {/* Auto-Approval Toggle Control */}
                <div className="mb-6 p-4 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 to-purple-50/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900 text-sm">Join Approval Policy:</span>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold tracking-wide ${
                        selectedClub?.requireApproval === false
                          ? 'bg-green-100 text-green-800 border border-green-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}>
                        {selectedClub?.requireApproval === false ? '⚡ Auto-Approval Enabled' : '🛡️ Manual Review Required'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {selectedClub?.requireApproval === false
                        ? 'New applicants are approved automatically when they submit a join request.'
                        : 'New applicants remain pending until a club representative or administrator approves them.'}
                    </p>
                  </div>
                  {(user?.isAdmin || isCoordinator || (String(selectedClub?._id || selectedClub?.id) && String(selectedClub?.leadership?.president?._id || selectedClub?.leadership?.president) === String(user?._id || user?.id))) && (
                    <button
                      onClick={() => handleToggleApproval(selectedClub?._id || selectedClub?.id, selectedClub?.requireApproval)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 whitespace-nowrap ${
                        selectedClub?.requireApproval === false
                          ? 'bg-amber-600 hover:bg-amber-700 text-white'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {selectedClub?.requireApproval === false ? 'Switch to Manual Review' : '⚡ Enable Auto-Approval'}
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {!(joinRequests || []).length ? (
                    <p className="text-gray-600 text-center py-8">
                      No pending join requests
                    </p>
                  ) : (
                    (joinRequests || []).map((request) => (
                      <div
                        key={request._id}
                        className={`border rounded-xl p-4 transition ${
                          request.applicationData
                            ? "border-rose-200 bg-rose-50/20 shadow-xs"
                            : "border-gray-200"
                        }`}>
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-gray-900">
                                {request.fullName}
                              </h3>
                              {request.applicationData && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                  ⚜️ Rotaract Recruitment (19 Answers)
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600">
                              {request.department} - {request.year}
                            </p>
                            {(request.studentId || request.applicationData?.studentId || request.user?.username) && (
                              <p className="text-sm font-semibold text-blue-700">
                                Student ID: {request.studentId || request.applicationData?.studentId || request.user?.username}
                              </p>
                            )}
                            {(request.contact || request.phone || request.email || request.applicationData?.email || request.applicationData?.phone) && (
                              <p className="text-xs text-slate-600">
                                Contact: {request.contact || request.phone || request.email || request.applicationData?.phone || request.applicationData?.email}
                              </p>
                            )}
                            {!request.user && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                Direct Student Applicant
                              </span>
                            )}
                            <p className="text-xs text-gray-500 mt-1">
                              Applied: {new Date(request.joinedAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2">
                             {(user?.isAdmin || isCoordinator || (String(selectedClub?._id || selectedClub?.id) && String(selectedClub?.leadership?.president?._id || selectedClub?.leadership?.president) === String(user?._id || user?.id))) ? (
                               <>
                                 <button
                                   onClick={() => handleApproveRequest(selectedClub._id || selectedClub.id, request._id)}
                                   className="bg-green-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-700 transition-colors shadow-sm">
                                   Approve
                                 </button>
                                 <button
                                   onClick={() => handleRejectRequest(selectedClub._id || selectedClub.id, request._id)}
                                   className="bg-red-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-red-700 transition-colors shadow-sm">
                                   Reject
                                 </button>
                               </>
                             ) : (
                               <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded text-xs font-bold uppercase">Pending Review</span>
                             )}
                           </div>
                        </div>

                        {request.applicationData ? (
                          <div className="mt-3 pt-3 border-t border-rose-100 space-y-2">
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                              {request.applicationData.phone && (
                                <span className="flex items-center gap-1 font-medium text-slate-700">
                                  📞 {request.applicationData.phone}
                                </span>
                              )}
                              {request.applicationData.telegram && (
                                <span className="flex items-center gap-1 font-medium text-sky-700">
                                  ✈️ {request.applicationData.telegram}
                                </span>
                              )}
                              {request.applicationData.timeCommitment && (
                                <span className="flex items-center gap-1 font-medium text-purple-700">
                                  ⏱️ {request.applicationData.timeCommitment}
                                </span>
                              )}
                              {request.applicationData.volunteerExperience && (
                                <span className="flex items-center gap-1 font-medium text-emerald-700">
                                  🤝 Volunteer: {request.applicationData.volunteerExperience}
                                </span>
                              )}
                            </div>

                            {request.background && (
                              <p className="text-xs text-slate-600 line-clamp-2">
                                <span className="font-semibold text-slate-700">Motivation: </span>
                                {request.applicationData.motivation || request.background}
                              </p>
                            )}

                            <button
                              type="button"
                              onClick={() => setViewingApplication(request)}
                              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition"
                            >
                              📋 View Complete 19-Question Application
                            </button>
                          </div>
                        ) : (
                          request.background && (
                            <div>
                              <p className="text-sm font-medium text-gray-700 mb-1">
                                Background:
                              </p>
                              <p className="text-sm text-gray-600">{request.background}</p>
                            </div>
                          )
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Activity Report Submission Modal (Club Rep) */}
        {showReportModal && selectedClub && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[75vh] flex flex-col">
              <div className="p-6 border-b border-gray-100 shrink-0 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <FileText className="text-purple-600" />
                  {reportFormData.reportType === 'ANNUAL_REPORT' ? 'Submit Annual Report' : 'Submit Activity Report'}
                </h2>
                <button onClick={() => setShowReportModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
              </div>

              <form onSubmit={handleSubmitReport} className="flex flex-col flex-1 h-full overflow-hidden">
                <div className="p-6 space-y-4 flex-1 overflow-y-auto max-h-[60vh]">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Report Title *</label>
                    <input
                      type="text"
                      required
                      value={reportFormData.title}
                      onChange={(e) => setReportFormData({ ...reportFormData, title: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                      placeholder="e.g. Annual Sports Day 2024"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Submission Type *</label>
                    <select
                      value={reportFormData.reportType}
                      onChange={(e) => setReportFormData({ ...reportFormData, reportType: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="ACTIVITY">General Activity Report</option>
                      <option value="ANNUAL_REPORT">Annual Report</option>
                      <option value="DOCUMENT">Club Document</option>
                      <option value="ADMIN_REQUEST">Request to Club Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Activity Date *</label>
                    <input
                      type="date"
                      required
                      value={reportFormData.date}
                      onChange={(e) => setReportFormData({ ...reportFormData, date: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Detailed Description *</label>
                    <textarea
                      required
                      value={reportFormData.description}
                      onChange={(e) => setReportFormData({ ...reportFormData, description: e.target.value })}
                      rows="5"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                      placeholder="Describe what happened, the impact, and attendance..."
                    ></textarea>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Document Link (Optional)</label>
                    <input
                      type="url"
                      value={reportFormData.documentUrl}
                      onChange={(e) => setReportFormData({ ...reportFormData, documentUrl: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                      placeholder="https://..."
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Physical File Upload (PDF/Images)</label>
                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg">
                      <div className="space-y-1 text-center">
                        <svg className="mx-auto h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        <div className="flex text-sm text-gray-600">
                          <label className="relative cursor-pointer bg-white rounded-md font-medium text-purple-600 hover:text-purple-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-purple-500">
                            <span>Upload a file</span>
                            <input
                              type="file"
                              className="sr-only"
                              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                              onChange={(e) => setReportFormData({ ...reportFormData, file: e.target.files[0] })}
                            />
                          </label>
                          <p className="pl-1">or drag and drop</p>
                        </div>
                        <p className="text-xs text-gray-500">{reportFormData.file ? reportFormData.file.name : 'PDF, PNG, JPG up to 10MB'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-6 border-t border-gray-100 bg-gray-50 rounded-b-2xl shrink-0 flex gap-4">
                  <button type="button" onClick={() => setShowReportModal(false)} className="flex-1 bg-white border border-gray-200 text-gray-700 font-bold py-3 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
                  <button type="submit" className="flex-1 bg-purple-600 text-white font-bold py-3 rounded-xl hover:bg-purple-700 transition-colors shadow-lg">Submit for Review</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Pending Reports List Modal (Coordinator) */}
        {showPendingReports && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Pending Activity Reports</h2>
                  <p className="text-gray-500 text-sm">Review submissions from Club Representatives</p>
                </div>
                <button onClick={() => setShowPendingReports(false)} className="text-gray-400 hover:text-gray-600">✕</button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
                {!(pendingReports || []).length ? (
                  <div className="text-center py-20">
                    <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-gray-900">All caught up!</h3>
                    <p className="text-gray-500">There are no pending reports to review.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(pendingReports || []).map(report => (
                      <div key={report._id} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm hover:border-indigo-300 transition-all group">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex gap-4">
                            <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                              <FileText />
                            </div>
                            <div>
                              <h4 className="font-bold text-lg text-gray-900">{report.title}</h4>
                              <p className="text-sm text-indigo-600 font-medium">{report.club?.name}</p>
                            </div>
                          </div>
                          <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest ${
                            report.status === 'PUBLISHED' || report.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 
                            report.status === 'RETURNED' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                          }`}>
                            {report.status === 'PUBLISHED' || report.status === 'APPROVED' ? 'Accepted' : 
                             report.status === 'RETURNED' ? 'Rejected' : 'Pending'}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-2 mb-4">{report.description}</p>
                        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                          <span className="text-xs text-gray-400">By {report.submittedBy?.name} on {new Date(report.date).toLocaleDateString()}</span>
                          <button
                            onClick={() => { setSelectedReport(report); setShowReportReviewModal(true); }}
                            className="text-indigo-600 text-sm font-bold flex items-center gap-1 hover:underline">
                            Open Detail View <Search className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-6 border-t border-gray-100 bg-white">
                <button onClick={() => setShowPendingReports(false)} className="w-full bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-black transition-colors">Close Dashboard</button>
              </div>
            </div>
          </div>
        )}
        {/* Manager Pending Reports List Modal */}
        {showManagerPendingReports && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Member Submissions</h2>
                  <p className="text-gray-500 text-sm">Review activity reports and documents submitted by your club members</p>
                </div>
                <button onClick={() => setShowManagerPendingReports(false)} className="text-gray-400 hover:text-gray-600">✕</button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
                {!(managerPendingReports || []).length ? (
                  <div className="text-center py-20">
                    <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-gray-900">All caught up!</h3>
                    <p className="text-gray-500">There are no pending member submissions to review.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(managerPendingReports || []).map(report => (
                      <div key={report._id} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm hover:border-indigo-300 transition-all group relative">
                        <div className="flex items-start justify-between mb-3 pr-8">
                          <div className="flex gap-4">
                            <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                              <FileText />
                            </div>
                            <div>
                              <h4 className="font-bold text-lg text-gray-900">{report.title}</h4>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest ${
                              report.status === 'PUBLISHED' || report.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 
                              report.status === 'RETURNED' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {report.status === 'PUBLISHED' || report.status === 'APPROVED' ? 'Accepted' : 
                               report.status === 'RETURNED' ? 'Rejected' : 'Pending'}
                            </span>
                            
                            {/* Dropdown Menu Trigger */}
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveDropdownId(activeDropdownId === report._id ? null : report._id);
                                }}
                                className="p-1 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
                              >
                                <MoreVertical className="w-5 h-5" />
                              </button>
                              
                              {activeDropdownId === report._id && (
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-2xl border border-gray-100 z-50 py-1 overflow-hidden">
                                  <button
                                    onClick={() => { setSelectedReport(report); setShowReportReviewModal(true); }}
                                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
                                  >
                                    <Search className="w-4 h-4 text-indigo-500" /> Review / Open
                                  </button>
                                  <div className="border-t border-gray-50 my-1"></div>
                                  <button
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      if (window.confirm("Are you sure you want to permanently delete this member submission?")) {
                                        try {
                                          await apiService.deleteReport(report._id);
                                          toast.success("Submission deleted successfully!");
                                          // Use the report's own club ID as the most reliable source
                                          const clubId = report.club?._id || report.club || selectedClubDetails?._id || selectedClubDetails?.id;
                                          fetchManagerPendingReports(clubId, true);
                                        } catch (err) {
                                          toast.error(err.message || "Failed to delete submission");
                                        }
                                      }
                                    }}
                                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors font-semibold text-left"
                                  >
                                    <span>🗑️</span> Remove Submission
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-2 mb-4">{report.description}</p>

                        {(report.feedback || report.coordinatorFeedback) && (
                          <div className="mb-4 p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-950">
                            <span className="font-bold flex items-center gap-1 mb-1 text-indigo-800">
                              💬 Reviewer Reply:
                            </span>
                            <p className="whitespace-pre-wrap">{report.feedback || report.coordinatorFeedback}</p>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                          <span className="text-xs text-gray-400">By {report.submittedBy?.name} on {new Date(report.date).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-6 border-t border-gray-100 bg-white">
                <button onClick={() => setShowManagerPendingReports(false)} className="w-full bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-black transition-colors">Close</button>
              </div>
            </div>
          </div>
        )}

        {/* Report Review Detail Modal */}
        {showReportReviewModal && selectedReport && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center p-4 z-[60]">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-8">
                <div className="flex gap-4 mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200">
                    <FileText className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-extrabold text-gray-900">{selectedReport.title}</h3>
                    <p className="text-indigo-600 font-bold tracking-tight">{selectedReport.club?.name || 'Member Submission'} Review</p>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-2xl p-6 mb-6">
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-tighter mb-4">Report Content</h4>
                  <div className="flex items-center gap-6 mb-4 text-sm font-medium text-gray-500">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" /> {new Date(selectedReport.date).toLocaleDateString()}
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" /> {selectedReport.submittedBy?.name}
                    </div>
                  </div>
                  <div className="text-gray-800 leading-relaxed whitespace-pre-wrap text-lg font-medium italic border-l-4 border-indigo-200 pl-4 py-2">
                    "{selectedReport.description}"
                  </div>
                  {/* The forced Download Block */}
                  <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="font-bold text-blue-800 mb-2">ATTACHED DOCUMENT:</p>
                    <a
                      href={selectedReport.fileUrl ? '#' : (selectedReport.documentUrl || '#')}
                      target={selectedReport.fileUrl ? undefined : '_blank'}
                      rel={selectedReport.fileUrl ? undefined : 'noreferrer'}
                      className="text-blue-600 underline font-medium hover:text-blue-800"
                      onClick={async (e) => {
                        if (selectedReport.fileUrl) {
                          e.preventDefault();
                          try {
                            await apiService.downloadReportFile(selectedReport.fileUrl, selectedReport.fileName);
                          } catch (err) {
                            toast.error(err.message || 'Failed to download report file.');
                          }
                          return;
                        }
                        if (!selectedReport.documentUrl) {
                          e.preventDefault();
                          toast.error('No file attached to this report.');
                        }
                      }}
                    >
                      📎 Click here to safely download the internal report file
                    </a>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-black text-gray-700 mb-2 uppercase tracking-widest">{showManagerPendingReports ? "Manager Feedback" : "Main Coordinator Feedback"}</label>
                    <textarea
                      value={reportFeedback}
                      onChange={(e) => setReportFeedback(e.target.value)}
                      placeholder="Add comments or reasons for returning the report..."
                      className="w-full px-5 py-4 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none min-h-[120px]"
                    ></textarea>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <button
                      onClick={() => handleReviewReport('RETURNED')}
                      className="flex items-center justify-center gap-2 bg-rose-50 text-rose-600 font-black py-4 rounded-2xl hover:bg-rose-100 transition-all border-2 border-rose-100 uppercase tracking-widest text-xs">
                      <XCircle className="w-5 h-5" /> Send Back (Return)
                    </button>
                    {showManagerPendingReports ? (
                      <button
                        onClick={() => handleReviewReport('PENDING_REVIEW')}
                        className="flex items-center justify-center gap-2 bg-purple-600 text-white font-black py-4 rounded-2xl hover:bg-purple-700 transition-all shadow-lg uppercase tracking-widest text-xs">
                        <CheckCircle className="w-5 h-5" /> Send to Coordinator
                      </button>
                    ) : (
                      <button
                        onClick={() => handleReviewReport('PUBLISHED')}
                        className="flex items-center justify-center gap-2 bg-emerald-600 text-white font-black py-4 rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 uppercase tracking-widest text-xs">
                        <CheckCircle className="w-5 h-5" /> Approve & Publish
                      </button>
                    )}
                  </div>

                </div>
                <div className="flex gap-4 mt-6 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => { setShowReportReviewModal(false); setReportFeedback(""); }}
                    className="flex-1 py-3 bg-gray-100 text-gray-500 font-bold hover:bg-gray-200 transition-colors rounded-xl text-xs uppercase tracking-widest"
                  >
                    Cancel Review
                  </button>
                  <button
                    onClick={async () => {
                      if (window.confirm("Are you sure you want to permanently delete this submission?")) {
                        try {
                          // Use the report's own club ID as the most reliable source
                          const clubId = selectedReport.club?._id || selectedReport.club || selectedClubDetails?._id || selectedClubDetails?.id;
                          await apiService.deleteReport(selectedReport._id);
                          toast.success("Submission deleted successfully!");
                          setShowReportReviewModal(false);
                          setSelectedReport(null);
                          fetchManagerPendingReports(clubId, true);
                        } catch (err) {
                          toast.error(err.message || "Failed to delete submission");
                        }
                      }
                    }}
                    className="flex-1 py-3 bg-red-600 text-white font-bold hover:bg-red-700 transition-colors rounded-xl text-xs uppercase tracking-widest"
                  >
                    🗑️ Delete Submission
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Club Reports View Modal (Public/Members) */}
        {showClubReports && selectedClub && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col">
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{selectedClub.name} - Activity Reports</h2>
                  <p className="text-gray-500 text-sm">View latest updates and achievements</p>
                </div>
                <button onClick={() => setShowClubReports(false)} className="text-gray-400 hover:text-gray-600">✕</button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
                {!(clubReports || []).length ? (
                  <div className="text-center py-20">
                    <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500 font-medium">No activity reports published yet.</p>
                  </div>
                ) : (() => {
                  const mySubmissions = (clubReports || []).filter(r =>
                    r.submittedBy?._id === (user?._id || user?.id) ||
                    r.submittedBy === (user?._id || user?.id)
                  );
                  const publishedReports = (clubReports || []).filter(r =>
                    (r.status === 'PUBLISHED' || r.status === 'APPROVED') &&
                    r.submittedBy?._id !== (user?._id || user?.id) &&
                    r.submittedBy !== (user?._id || user?.id)
                  );

                  return (
                    <div className="space-y-8">

                      {/* ── MY SUBMISSIONS SECTION ── */}
                      {mySubmissions.length > 0 && (
                        <div>
                          <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <FileText className="w-3.5 h-3.5" /> My Submissions
                          </h3>
                          <div className="space-y-4">
                            {mySubmissions.map((report) => (
                              <div
                                key={report._id}
                                className={`bg-white rounded-2xl shadow-sm border-2 relative overflow-hidden ${
                                  report.status === 'RETURNED'
                                    ? 'border-rose-300'
                                    : report.status === 'PUBLISHED' || report.status === 'APPROVED'
                                    ? 'border-emerald-200'
                                    : 'border-amber-200'
                                }`}
                              >
                                {/* Status stripe on left */}
                                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                                  report.status === 'RETURNED' ? 'bg-rose-500' :
                                  report.status === 'PUBLISHED' || report.status === 'APPROVED' ? 'bg-emerald-500' :
                                  'bg-amber-400'
                                }`} />

                                <div className="pl-5 pr-5 pt-4 pb-4">
                                  <div className="flex items-start justify-between mb-2">
                                    <div>
                                      <h4 className="font-bold text-gray-900">
                                        {report.title}
                                        {report.reportType === 'ANNUAL_REPORT' && (
                                          <span className="ml-2 text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded-full font-bold uppercase">Annual Report</span>
                                        )}
                                      </h4>
                                      <span className="text-xs text-gray-400">{new Date(report.date).toLocaleDateString()}</span>
                                    </div>
                                    <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shrink-0 ml-3 ${
                                      report.status === 'PUBLISHED' || report.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' :
                                      report.status === 'RETURNED' ? 'bg-rose-100 text-rose-700' :
                                      'bg-amber-100 text-amber-700'
                                    }`}>
                                      {report.status === 'PUBLISHED' || report.status === 'APPROVED' ? '✓ Published' :
                                       report.status === 'RETURNED' ? '✗ Returned' :
                                       report.status === 'PENDING_MANAGER' ? '⏳ Awaiting Manager' :
                                       '⏳ Pending Review'}
                                    </span>
                                  </div>

                                  <p className="text-gray-600 text-sm leading-relaxed mb-3 whitespace-pre-wrap line-clamp-2">{report.description}</p>

                                  {/* ── COORDINATOR FEEDBACK BLOCK ── */}
                                  {(report.feedback || report.coordinatorFeedback) ? (
                                    <div className={`p-4 rounded-xl text-sm mb-3 border-l-4 ${
                                      report.status === 'RETURNED'
                                        ? 'bg-rose-50 border-rose-400 text-rose-950'
                                        : 'bg-amber-50 border-amber-400 text-amber-950'
                                    }`}>
                                      <p className={`font-black text-xs uppercase tracking-widest mb-2 flex items-center gap-1.5 ${
                                        report.status === 'RETURNED' ? 'text-rose-600' : 'text-amber-700'
                                      }`}>
                                        💬 {report.status === 'RETURNED' ? 'Coordinator Reason for Return:' : 'Coordinator Reply:'}
                                      </p>
                                      <p className="whitespace-pre-wrap leading-relaxed">{report.feedback || report.coordinatorFeedback}</p>
                                    </div>
                                  ) : report.status === 'RETURNED' ? (
                                    <div className="p-3 rounded-xl text-sm mb-3 bg-rose-50 border border-rose-200 text-rose-700 italic">
                                      Report was returned. No specific feedback message was left.
                                    </div>
                                  ) : null}

                                  {/* Download link if file attached */}
                                  {report.fileUrl && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          await apiService.downloadReportFile(report.fileUrl, report.fileName);
                                        } catch (err) {
                                          toast.error(err.message || 'Failed to download attachment');
                                        }
                                      }}
                                      className="inline-flex items-center gap-1.5 text-xs text-indigo-600 font-semibold hover:underline"
                                    >
                                      📎 Download Attachment
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* ── PUBLISHED REPORTS FROM OTHERS ── */}
                      {publishedReports.length > 0 && (
                        <div>
                          {mySubmissions.length > 0 && (
                            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                              <CheckCircle className="w-3.5 h-3.5" /> Published Club Activity Reports
                            </h3>
                          )}
                          <div className="space-y-6">
                            {publishedReports.map((report) => (
                              <div key={report._id} className={`bg-white p-6 rounded-2xl shadow-sm border relative ${report.reportType === 'ANNUAL_REPORT' ? 'border-red-200 bg-red-50/10' : 'border-gray-100'}`}>
                                <div className="flex justify-between items-start mb-4 pr-8">
                                  <div>
                                    <h3 className="text-lg font-bold text-gray-900">
                                      {report.title}
                                      {report.reportType === 'ANNUAL_REPORT' && <span className="ml-2 text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded-full font-bold uppercase">Annual Report</span>}
                                    </h3>
                                    <span className="text-xs text-gray-400 font-medium">{new Date(report.date).toLocaleDateString()}</span>
                                  </div>

                                  {/* Dropdown Menu Trigger */}
                                  <div className="absolute top-6 right-6">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveDropdownId(activeDropdownId === report._id ? null : report._id);
                                      }}
                                      className="p-1 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
                                      title="More Options"
                                    >
                                      <MoreVertical className="w-5 h-5" />
                                    </button>

                                    {activeDropdownId === report._id && (
                                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-2xl border border-gray-100 z-50 py-1 overflow-hidden">
                                        {report.fileUrl && (
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              try {
                                                await apiService.downloadReportFile(report.fileUrl, report.fileName);
                                              } catch (err) {
                                                toast.error(err.message || 'Failed to download file');
                                              }
                                            }}
                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
                                          >
                                            <span>📄</span> Download File
                                          </button>
                                        )}
                                        {(isLeader || isCoordinator || user?.isAdmin) && (
                                          <>
                                            <div className="border-t border-gray-50 my-1"></div>
                                            <button
                                              onClick={async () => {
                                                if (window.confirm("Are you sure you want to permanently delete this report?")) {
                                                  try {
                                                    await apiService.deleteReport(report._id);
                                                    toast.success("Report deleted successfully!");
                                                    const clubId = selectedClub._id || selectedClub.id;
                                                    const reports = await apiService.getClubReports(clubId);
                                                    setClubReports(reports);
                                                  } catch (error) {
                                                    toast.error(error.message || "Failed to delete report");
                                                  }
                                                }
                                              }}
                                              className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors font-semibold text-left"
                                            >
                                              <span>🗑️</span> Delete Report
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <p className="text-gray-600 text-sm leading-relaxed mb-4 whitespace-pre-wrap">{report.description}</p>

                                {(report.feedback || report.coordinatorFeedback) && (
                                  <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-950">
                                    <span className="font-bold flex items-center gap-1.5 mb-1 text-amber-800">
                                      💬 Coordinator Reply:
                                    </span>
                                    <p className="whitespace-pre-wrap">{report.feedback || report.coordinatorFeedback}</p>
                                  </div>
                                )}

                                <div className="flex flex-col gap-2">
                                  {(report.status === 'PUBLISHED' || report.status === 'APPROVED') && (
                                    <div className="flex items-center gap-2 text-xs text-green-700 font-bold bg-green-50 w-fit px-3 py-1 rounded-full border border-green-200">
                                      <CheckCircle className="w-3 h-3" /> {report.status === 'APPROVED' ? 'APPROVED BY COORDINATOR' : 'PUBLISHED ACTIVITY'}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Empty state when no data in either section */}
                      {mySubmissions.length === 0 && publishedReports.length === 0 && (
                        <div className="text-center py-20">
                          <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500 font-medium">No activity reports published yet.</p>
                        </div>
                      )}

                    </div>
                  );
                })()}
              </div>
              <div className="p-6 border-t border-gray-100 bg-white">
                <button onClick={() => setShowClubReports(false)} className="w-full bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-black transition-colors">Close View</button>
              </div>
            </div>
          </div>
        )}

        {/* Ask Question Modal */}
        {showAskModal && selectedClub && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-md w-full">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-gray-900">
                    Ask {selectedClub.name} a Question
                  </h2>
                  <button onClick={() => setShowAskModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
                </div>
                <form onSubmit={handleAskQuestion}>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Message</label>
                    <textarea
                      required
                      value={askContent}
                      onChange={(e) => setAskContent(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                      rows="4"
                      placeholder="Type your question here..."
                    />
                  </div>
                  <div className="flex gap-4">
                    <button type="button" onClick={() => setShowAskModal(false)} className="flex-1 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
                    <button type="submit" className="flex-1 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">Send</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Rep Inbox Modal */}
        {showInboxModal && selectedClubDetails && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[70]">
            <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Mail className="w-5 h-5 text-indigo-600" />
                  {selectedClubDetails.name} Inbox
                </h2>
                <button onClick={() => setShowInboxModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
              </div>
              <div className="p-6 overflow-y-auto flex-1 bg-gray-50">
                {!(inboxMessages || []).length ? (
                  <p className="text-center text-gray-500 py-8 italic">No messages in inbox.</p>
                ) : (
                  <div className="space-y-4">
                    {(inboxMessages || []).map(msg => (
                      <div key={msg._id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <span className="font-bold text-gray-900 text-sm">{msg.sender?.name}</span>
                            <span className="text-xs text-gray-500 ml-2">({msg.sender?.email})</span>
                          </div>
                          <span className={`px-2 py-1 text-xs font-semibold rounded-full ${msg.status === 'Answered' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                            {msg.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 mb-4 bg-gray-50 p-3 rounded-lg border border-gray-100">{msg.content}</p>

                        {msg.status === 'Answered' ? (
                          <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-100">
                            <span className="text-xs font-bold text-indigo-800 block mb-1">Your Reply:</span>
                            <p className="text-sm text-indigo-900">{msg.response}</p>
                          </div>
                        ) : (
                          replyingTo === msg._id ? (
                            <div className="mt-4">
                              <textarea
                                value={replyContent}
                                onChange={(e) => setReplyContent(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 mb-2"
                                rows="3"
                                placeholder="Type your reply..."
                              />
                              <div className="flex justify-end gap-2">
                                <button onClick={() => { setReplyingTo(null); setReplyContent(""); }} className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
                                <button onClick={() => handleReplyToMessage(msg._id)} className="px-3 py-1 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">Send Reply</button>
                              </div>
                            </div>
                          ) : (
                            <button onClick={() => { setReplyingTo(msg._id); setReplyContent(""); }} className="text-sm text-indigo-600 font-medium hover:text-indigo-800 flex items-center gap-1">
                              <Edit className="w-3 h-3" /> Reply
                            </button>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          🏛️  UNIVERSITY REFERENCE TEMPLATES & ANNUAL SERVICE SAMPLES
          Visible to ALL logged-in users. Upload only for Admin/Coordinator.
          ══════════════════════════════════════════════════════════════════ */}
      {user && (user?.isAdmin || isCoordinator) && (
        <section className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {/* Section header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg">
                <BookOpen className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">🏛️ University Reference Templates</h2>
                <p className="text-sm text-gray-500 mt-0.5">Official documents & annual service samples for club representatives</p>
              </div>
            </div>

            {/* Admin upload toggle */}
            {(user?.isAdmin || isCoordinator) && (
              <button
                id="template-upload-toggle-btn"
                onClick={() => setShowTemplateUpload(v => !v)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm font-semibold rounded-xl shadow-md hover:shadow-lg hover:from-indigo-700 hover:to-purple-700 transition-all duration-200"
              >
                <Upload className="w-4 h-4" />
                {showTemplateUpload ? 'Cancel Upload' : 'Upload New Template'}
              </button>
            )}
          </div>

          {/* Admin upload form */}
          {showTemplateUpload && (user?.isAdmin || isCoordinator) && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8 bg-white rounded-2xl border border-indigo-100 shadow-lg p-6"
            >
              <h3 className="text-lg font-bold text-gray-800 mb-5 flex items-center gap-2">
                <Upload className="w-5 h-5 text-indigo-600" /> Upload Reference Document
              </h3>
              <form onSubmit={handleUploadTemplate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Document Title <span className="text-red-500">*</span></label>
                  <input
                    id="template-title-input"
                    type="text"
                    value={templateForm.title}
                    onChange={e => setTemplateForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. Annual Activity Report Template 2025"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select
                    id="template-category-select"
                    value={templateForm.category}
                    onChange={e => setTemplateForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  >
                    {['Annual Report','Budget Request','Event Proposal','Membership Form','Activity Plan','Financial Statement','Other'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">File (PDF / Word / Excel) <span className="text-red-500">*</span></label>
                  <input
                    id="template-file-input"
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                    onChange={e => setTemplateForm(f => ({ ...f, file: e.target.files[0] }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    id="template-desc-input"
                    value={templateForm.description}
                    onChange={e => setTemplateForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Brief description of what this document is for..."
                    rows={2}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    id="template-upload-submit-btn"
                    type="submit"
                    disabled={uploadingTemplate}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                  >
                    {uploadingTemplate ? (
                      <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Uploading...</>
                    ) : (
                      <><Upload className="w-4 h-4" /> Publish Template</>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* Template grid */}
          {loadingTemplates ? (
            <div className="flex justify-center items-center py-16">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <span className="ml-3 text-gray-500 text-sm">Loading templates...</span>
            </div>
          ) : !(templates || []).length ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300">
              <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 font-medium">No reference templates uploaded yet.</p>
              {(user?.isAdmin || isCoordinator) && (
                <p className="text-sm text-indigo-500 mt-1">Use the "Upload New Template" button above to add your first document.</p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {(templates || []).map((tmpl, idx) => (
                <motion.div
                  key={tmpl._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className="group relative bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden"
                >
                  {/* Coloured top bar by category */}
                  <div className={`h-1.5 w-full ${
                    tmpl.category === 'Annual Report' ? 'bg-gradient-to-r from-blue-500 to-indigo-500' :
                    tmpl.category === 'Budget Request' ? 'bg-gradient-to-r from-green-500 to-emerald-500' :
                    tmpl.category === 'Event Proposal' ? 'bg-gradient-to-r from-orange-500 to-amber-500' :
                    tmpl.category === 'Membership Form' ? 'bg-gradient-to-r from-pink-500 to-rose-500' :
                    tmpl.category === 'Activity Plan' ? 'bg-gradient-to-r from-teal-500 to-cyan-500' :
                    tmpl.category === 'Financial Statement' ? 'bg-gradient-to-r from-violet-500 to-purple-500' :
                    'bg-gradient-to-r from-gray-400 to-slate-500'
                  }`} />

                  <div className="p-5">
                    {/* Category badge */}
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 mb-3">
                      {tmpl.category}
                    </span>

                    {/* File icon + title */}
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-5 h-5 text-red-500" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-gray-900 text-sm leading-snug line-clamp-2">{tmpl.title}</h3>
                        {tmpl.description && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2">{tmpl.description}</p>
                        )}
                      </div>
                    </div>

                    {/* Meta */}
                    <div className="text-xs text-gray-400 mb-4">
                      Uploaded by <span className="font-medium text-gray-600">{tmpl.uploadedByName || tmpl.uploadedBy?.name || 'Admin'}</span>
                      &nbsp;·&nbsp;
                      {new Date(tmpl.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {tmpl.downloadCount > 0 && (
                        <span> &nbsp;·&nbsp; {tmpl.downloadCount} download{tmpl.downloadCount !== 1 ? 's' : ''}</span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        id={`template-download-btn-${tmpl._id}`}
                        onClick={async () => {
                          try {
                            const user = JSON.parse(localStorage.getItem('user') || '{}');
                            const filename = tmpl.pdfUrl?.split('/').pop();
                            const res = await fetch(`${apiService.baseURL}/templates/download/${filename}`, {
                              headers: { 
                                Authorization: `Bearer ${user.token}`,
                                'bypass-tunnel-reminder': 'true'
                              }
                            });
                            if (!res.ok) throw new Error('Download failed');
                            const blob = await res.blob();
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = tmpl.fileName || filename;
                            document.body.appendChild(a);
                            a.click();
                            a.remove();
                            URL.revokeObjectURL(url);
                            setTemplates(prev => {
                              const updated = prev.map(t => t._id === tmpl._id ? { ...t, downloadCount: (t.downloadCount||0)+1 } : t);
                              localStorage.setItem('cached_templates', JSON.stringify(updated));
                              return updated;
                            });
                          } catch (err) {
                            toast.error('Failed to download file. Please try again.');
                          }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-sm hover:shadow-md"
                      >
                        <Download className="w-3.5 h-3.5" />
                        📥 Download Reference PDF
                      </button>

                      {/* Admin delete */}
                      {(user?.isAdmin || isCoordinator) && (
                        <button
                          id={`template-delete-btn-${tmpl._id}`}
                          onClick={() => handleDeleteTemplate(tmpl._id)}
                          className="p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Delete template"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── CertificateTemplate Full-Screen Portal Overlay ──────────────────
           Rendered into document.body to escape stacking context issues.
           Triggered by setActiveCertificateData; dismissed by onDispose.   */}
      {activeCertificateData && createPortal(
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 99999,
            overflowY: 'auto',
            backgroundColor: 'rgba(0,0,0,0.92)',
          }}
        >
          <CertificateTemplate
            data={activeCertificateData}
            onDispose={() => setActiveCertificateData(null)}
          />
        </div>,
        document.body
      )}

      {/* Missing Amharic Name Modal */}
      {missingAmharicNamePrompt && createPortal(
        <div className="fixed inset-0 z-[999999] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl relative border border-slate-100">
            <h3 className="text-xl font-black text-slate-800 mb-2 flex items-center gap-2">
              <AlertTriangle className="text-amber-500 w-5 h-5" />
              Amharic Name Required
            </h3>
            <p className="text-sm text-slate-600 mb-4 font-medium leading-relaxed">
              Amharic name is required to generate the bilingual certificate. Please enter the student's Amharic name below.
            </p>
            <input
              type="text"
              value={missingAmharicNameInput}
              onChange={(e) => setMissingAmharicNameInput(e.target.value)}
              placeholder="e.g. ጊዘው ፈጠነ"
              className="w-full px-4 py-3 border border-slate-200 rounded-xl mb-4 font-amharic outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all text-slate-900"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setMissingAmharicNamePrompt(null)}
                className="px-4 py-2 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                disabled={missingAmharicNameLoading}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveMissingAmharicName}
                disabled={missingAmharicNameLoading}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-sky-600 hover:bg-sky-700 text-white transition-colors flex items-center gap-2 shadow-md shadow-sky-600/20"
              >
                {missingAmharicNameLoading ? <Loader className="w-4 h-4 animate-spin" /> : "Save & Continue"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
