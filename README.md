

## Restaurant Ordering Workflow

```mermaid
flowchart TD
    Start["Customer scans table QR code"] --> Choice{"Continue as guest or sign in?"}
    Choice -->|"Guest"| Menu["Browse menu and place order"]
    Choice -->|"Sign in or sign up"| Menu
    Menu --> Order["Order is received"]
    Order --> Kitchen["Kitchen sees and prepares order"]
    Kitchen --> Update["Kitchen updates status and estimated time"]
    Update --> Track["Customer tracks their own order"]
    Update --> Ready["Order is ready"]
    Ready --> Bill["Billing counter handles the bill and payment"]
    Bill --> Report["Management views sales and payment reports"]

    Choice -->|"Signed-in customer opts in"| Offers["Receive discount and birthday offers"]
```



# Restaurant Ordering and Billing System

A cloud-based restaurant ordering and billing system built using a microservices architecture.

Customers can scan a QR code at their table, browse the menu on their phones, place orders, and make payments. Restaurant staff can use a separate dashboard to view orders, update their status, and manage billing.

> **Project status:** Planning and development. The features and technologies below describe the proposed system and may change during implementation.

---

## Problem Statement

In many restaurants, customers must wait for a staff member to take their order, while restaurant staff manually communicate order details to the kitchen and billing counter. This process can cause delays, order mistakes, and difficulty tracking payments.

This project aims to create a mobile-friendly, QR-based ordering system that connects customers, restaurant staff, and the billing process. The system will use containerized microservices and store restaurant data in a relational database.

---

## Project Objectives

- Allow customers to access the restaurant menu by scanning a QR code.
- Provide a mobile-friendly website for browsing food items and placing orders.
- Show an estimated preparation time and order status.
- Provide a separate dashboard for restaurant staff.
- Store order, billing, and payment information in a database.
- Support pay-at-counter and online payments.
- Build backend services using microservices and Docker.
- Deploy the application on AWS.

# area to be focued for a self healing infrastructure
## Architecture
```mermaid
flowchart TD
    EC2[EC2 Instance\nCPUUtilization] -->|Metric > 90% for 5 mins| CW[CloudWatch Alarm\nState: ALARM]
    CW -->|Alarm State Change Event| EB[EventBridge Rule]
    EB -->|Invoke| L[AWS Lambda\nremediator.py]
    L -->|Stage 1: Restart App Service| SSM[SSM Run Command\nAWS-RunShellScript]
    SSM -->|Success| OK([Resolved\nService Restarted])
    SSM -->|Failed or Still High| ASG[Auto Scaling Group\nSetDesiredCapacity +1]
    ASG --> SNS[Amazon SNS\nSend Alert Email]
    L -.->|Parse Error / Critical Failure| SNS
   
```



1. Detection (Monitoring & Alerting)Amazon CloudWatch: Metrics, logs, alarms (CPU, memory, 5xx errors, disk)AWS X-Ray: Distributed tracing for microservicesCloudWatch Logs Insights / OpenSearch: Log anomaly detectionGuardDuty + Health Dashboard: For security / AWS service issues2. Diagnose (Event Routing & Intelligence)Amazon EventBridge: The central nervous system — routes CloudWatch Alarms to actionsAWS Lambda: Runs your diagnosis logic (check logs, decide root cause)AWS Systems Manager OpsCenter / Incident Manager: Correlate and track incidents3. Remediate (Automated Actions)AWS Systems Manager Automation: Pre-built runbooks (restart EC2, run commands)Lambda + Boto3: Custom fix logic (e.g., restart ECS task, trigger redeploy)Auto Scaling Groups / ECS Service Auto Scaling: Self-heal by replacing unhealthy instancesELB Health Checks: Auto-drain bad targetsAWS Step Functions: For multi-step remediation workflows with approval gates4. Learn, Audit & EscalateSNS / PagerDuty / Slack: Notify humans only when auto-fix failsCloudTrail: Audit every automated actionDynamoDB: Store incident history to learn patternsTypical 




# Restaurant ordering app

FastAPI serves the API and a plain HTML, CSS, and JavaScript website. No React or frontend build
step is needed.

## Run the website and API

From the project root, start the single FastAPI server:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --app-dir backend
```

Open `http://localhost:8000/t/demo`. The API docs are at `http://localhost:8000/docs`. The starter
currently serves health, a demo table session, and the sample menu; ordering, billing, staff access,
and persistent storage are not implemented yet.
#