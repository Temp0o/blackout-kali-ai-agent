<div align="center">

# Blackout

**A local AI agent for Kali Linux, built for authorized security testing.**

![Status](https://img.shields.io/badge/status-work%20in%20progress-orange?style=for-the-badge)
![Platform](https://img.shields.io/badge/platform-Kali%20Linux-557C94?style=for-the-badge&logo=kalilinux&logoColor=white)
![License](https://img.shields.io/badge/use-authorized%20testing%20only-red?style=for-the-badge)

[Overview](#overview) ·
[Features](#features) ·
[Status](#status) ·
[Requirements](#requirements) ·
[Ethical use](#ethical-use)

</div>

---

## Overview

Blackout is a locally-run AI agent intended to assist with security assessments on Kali Linux. The goal is a model with a deep, practical understanding of the Kali toolset that can help plan and carry out testing workflows on systems you are authorized to test, instead of relying on a cloud API for every step.

This project is early and under active development. Everything below describes the intended direction, not a finished product.

## Features

- **Runs locally on Kali** — no dependency on a remote API for core operation.
- **Deep familiarity with the Kali toolset** — tuned to understand common tools and how they fit into a testing workflow, rather than treating them as opaque commands.
- **Workflow assistance** — helps plan and sequence testing steps for a given target/objective.
- **Human oversight** — intended to support review and approval before impactful actions are taken, not to run fully unattended.
- **Logging** — actions and results are intended to be recorded for review and reporting.

> Feature set is still being defined and will be updated as the project takes shape.

## Status

🚧 Early development — architecture and scope are still being worked out.

## Requirements

- Kali Linux
- Details on hardware/model requirements to come.

## Ethical use

This project is intended **strictly for use on systems you own or have explicit, written authorization to test.** It is a tool to assist authorized penetration testers and security researchers, not a tool for unauthorized access. Unauthorized use against systems you don't have permission to test is illegal and is not the intended or supported use of this project.
